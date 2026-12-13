// Vercel serverless function: POST /api/scene
// 1) Generates a realistic first-person photo of the chosen environment with a Gemini image model.
// 2) Asks a Gemini vision model to locate the everyday objects in THAT photo (labels + bounding boxes),
//    so find-the-object tasks always use objects that are really in the picture.
// Env vars: GEMINI_API_KEY (required), GEMINI_IMAGE_MODEL, GEMINI_VISION_MODEL, AI_MODE=mock, ADMIN_KEY, ALLOWED_ORIGIN

const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const VISION_MODEL = process.env.GEMINI_VISION_MODEL || "gemini-flash-latest";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models/";

const ENV = {
  supermarket: {
    scene: "an aisle in a real, ordinary supermarket, seen at eye level while standing in the aisle",
    items: "shelves with milk cartons, bread loaves, cheese, eggs, apples, bananas, bottles of juice and olive oil, cereal boxes, a shopping basket on the floor, a trolley, price tags on the shelf edges",
  },
  cafe: {
    scene: "the inside of a real, cosy neighbourhood café, seen at eye level from a seat",
    items: "wooden tables and chairs, cups of coffee, a teapot, croissants and cakes in a glass display, an espresso machine on the counter, a menu board, a potted plant, a wall clock, pendant lamps, a laptop on a table",
  },
  classroom: {
    scene: "a real university classroom, seen at eye level from a student's desk",
    items: "a whiteboard, rows of desks and chairs, a backpack, stacked books, a laptop, a water bottle, a wall clock, a window, a projector, a pencil case, a waste bin",
  },
  street: {
    scene: "a real city street with a pedestrian crossing, seen at eye level from the pavement on a clear day",
    items: "parked cars, a bicycle, a traffic light, a bus stop with a bench, a street lamp, a trash bin, trees, a dog on a lead, a shop awning, a scooter, a post box",
  },
};
const CONDITIONS = new Set(["cataract", "hemianopia", "hearing"]);

// Best-effort in-memory rate limit (per warm instance).
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 60 * 60 * 1000, max = 20;
  const arr = (hits.get(ip) || []).filter(t => now - t < win);
  arr.push(now); hits.set(ip, arr);
  return arr.length > max;
}

async function gemini(model, body, timeoutMs = 55000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE}${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify(body), signal: ctrl.signal,
    });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, data };
  } finally { clearTimeout(t); }
}

function imagePrompt(environment) {
  const e = ENV[environment];
  return [
    `A realistic, natural-looking photograph of ${e.scene}.`,
    `Clearly visible, well separated everyday objects such as ${e.items}.`,
    "Spread the objects across the whole frame, both the left and the right half.",
    "Shot on a normal smartphone camera, natural light, sharp focus, true-to-life colours, landscape orientation.",
    "No readable text, no logos or brand names, no watermarks, no identifiable faces.",
    "The photo must look normal and healthy-sighted: do NOT add blur, distortion or any vision effect.",
  ].join(" ");
}

const DETECT_PROMPT = [
  "Find up to 14 distinct everyday objects in this photo that a person could be asked to find, such as a milk carton, a table or a coffee cup.",
  "Only include objects that are clearly visible and easy to recognise. Do not include people, faces, text, walls, floor, ceiling or sky.",
  "Give each object a short, unique English label of 1 to 3 words (for example 'red apple', 'wall clock'). If there are several of the same kind, choose the single clearest one and make the label unique.",
  "Return box_2d as [ymin, xmin, ymax, xmax] normalised to 0-1000.",
].join(" ");

const DETECT_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: { label: { type: "STRING" }, box_2d: { type: "ARRAY", items: { type: "INTEGER" } } },
    required: ["label", "box_2d"],
  },
};

// Clean up detections: valid boxes, sensible sizes, unique labels.
function cleanObjects(list) {
  const out = [], seen = new Set();
  for (const o of Array.isArray(list) ? list : []) {
    if (!o || typeof o.label !== "string" || !Array.isArray(o.box_2d) || o.box_2d.length !== 4) continue;
    let [y0, x0, y1, x1] = o.box_2d.map(Number);
    if ([y0, x0, y1, x1].some(v => !Number.isFinite(v))) continue;
    [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)]; [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)];
    const c = v => Math.max(0, Math.min(1000, v)) / 1000;
    const box = { x: c(x0), y: c(y0), w: c(x1) - c(x0), h: c(y1) - c(y0) };
    const area = box.w * box.h;
    if (area < 0.0015 || area > 0.35 || box.w < 0.02 || box.h < 0.02) continue;
    const label = o.label.trim().toLowerCase().replace(/[^a-z0-9 '\-]/g, "").slice(0, 32);
    if (!label || seen.has(label) || /\b(person|people|man|woman|face|text|wall|floor|ceiling|sky)\b/.test(label)) continue;
    seen.add(label); out.push({ label, ...box });
  }
  return out.slice(0, 14);
}

async function detectObjects(mime, b64) {
  const { status, data } = await gemini(VISION_MODEL, {
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: mime, data: b64 } }, { text: DETECT_PROMPT }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: DETECT_SCHEMA, temperature: 0.2 },
  }, 40000);
  if (status !== 200) { console.error("Detection error", status, JSON.stringify(data).slice(0, 300)); return []; }
  const text = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  try { return cleanObjects(JSON.parse(text)); } catch { return []; }
}

module.exports = async (req, res) => {
  const origin = process.env.ALLOWED_ORIGIN;
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const { condition, environment } = b || {};
  if (!ENV[environment] || !CONDITIONS.has(condition)) return res.status(400).json({ error: "Invalid selection" });

  const isAdmin = process.env.ADMIN_KEY && req.headers["x-admin-key"] === process.env.ADMIN_KEY;
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";

  if (process.env.AI_MODE === "mock") {
    await new Promise(r => setTimeout(r, 1200));
    const m = mockScene(environment);
    return res.status(200).json({ image: m.image, objects: m.objects, model: "mock (no real AI)" });
  }
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: "AI service not configured" });
  if (!isAdmin && limited(ip)) return res.status(429).json({ error: "Too many requests, please try again later" });

  try {
    const body = { contents: [{ role: "user", parts: [{ text: imagePrompt(environment) }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "16:9" } } };
    let { status, data } = await gemini(IMAGE_MODEL, body);
    if (status === 400) { delete body.generationConfig.imageConfig; ({ status, data } = await gemini(IMAGE_MODEL, body)); }
    if (status !== 200) { console.error("Gemini image error", status, JSON.stringify(data).slice(0, 500)); return res.status(502).json({ error: "AI service error" }); }
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const inline = parts.map(p => p.inlineData || p.inline_data).find(Boolean);
    if (!inline?.data) return res.status(502).json({ error: "No image returned" });
    const mime = inline.mimeType || inline.mime_type || "image/png";
    const objects = condition === "hearing" ? [] : await detectObjects(mime, inline.data);
    return res.status(200).json({ image: `data:${mime};base64,${inline.data}`, objects, model: IMAGE_MODEL });
  } catch (e) {
    console.error("Scene generation failed", e.message);
    return res.status(504).json({ error: "AI service timeout" });
  }
};

// Mock scene for testing without a key: simple labelled shapes with known boxes.
function mockScene(environment) {
  const sets = {
    supermarket: ["milk carton", "bread loaf", "red apple", "cheese", "juice bottle", "egg box", "cereal box", "shopping basket"],
    cafe: ["coffee cup", "croissant", "teapot", "potted plant", "wall clock", "laptop", "cake", "lamp"],
    classroom: ["backpack", "laptop", "wall clock", "water bottle", "book stack", "pencil case", "waste bin", "projector"],
    street: ["bicycle", "traffic light", "bench", "trash bin", "post box", "scooter", "street lamp", "dog"],
  };
  const bg = { supermarket: ["#9ad1d4", "#3a6ea5"], cafe: ["#e0b084", "#6f4518"], classroom: ["#b8d8ba", "#386641"], street: ["#a9d6e5", "#2c3e50"] }[environment];
  const colors = ["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#8338ec", "#3a86ff", "#ff006e", "#fb5607"];
  const W = 1600, H = 900, objects = [];
  let shapes = "";
  sets[environment].forEach((label, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 80 + col * 380 + (i * 37) % 60, y = 120 + row * 380 + (i * 53) % 50, w = 200, h = 170;
    shapes += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24" fill="${colors[i]}"/><text x="${x + w / 2}" y="${y + h / 2 + 10}" font-family="Arial" font-size="26" fill="#fff" text-anchor="middle">${label}</text>`;
    objects.push({ label, x: x / W, y: y / H, w: w / W, h: h / H });
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/><text x="800" y="70" font-family="Arial" font-size="40" font-weight="700" fill="#fff" text-anchor="middle" opacity=".8">MOCK AI SCENE · ${environment}</text>${shapes}</svg>`;
  return { image: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"), objects };
}

module.exports.cleanObjects = cleanObjects;
