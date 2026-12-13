// Tests api/scene.js and api/speech.js WITHOUT a real Gemini key: Gemini's responses are faked.
// Run:  node tests/test-scene.js
const path = require("path");
const SCENE = path.join(__dirname, "..", "api", "scene.js");
const SPEECH = path.join(__dirname, "..", "api", "speech.js");
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const IMG_OK = { candidates: [{ content: { parts: [{ text: "Here is the photo." }, { inlineData: { mimeType: "image/png", data: PNG } }] } }] };
const DETECT = list => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(list) }] } }] });
const GOOD = [
  { label: "Milk carton", box_2d: [100, 100, 300, 200] }, { label: "bread loaf", box_2d: [400, 500, 600, 700] },
  { label: "red apple", box_2d: [700, 50, 800, 150] }, { label: "cheese", box_2d: [200, 800, 350, 950] },
  { label: "shopping basket", box_2d: [600, 300, 900, 500] }, { label: "egg box", box_2d: [50, 400, 150, 550] },
];

function load(file, env) {
  delete require.cache[require.resolve(file)];
  for (const k of ["GEMINI_API_KEY", "AI_MODE", "ADMIN_KEY"]) delete process.env[k];
  Object.assign(process.env, env); return require(file);
}
function call(handler, body, ip = "1.1.1.1", method = "POST", headers = {}) {
  return new Promise(resolve => {
    const res = { code: 200, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { resolve({ code: this.code, body: o }); }, end() { resolve({ code: this.code, body: null }); } };
    handler({ method, body, headers: { "x-forwarded-for": ip, ...headers } }, res);
  });
}
let sent = [];
function fake(...responses) {
  sent = [];
  global.fetch = async (url, opts) => { sent.push({ url, body: JSON.parse(opts.body), headers: opts.headers }); const r = responses.shift(); if (r instanceof Error) throw r; return { status: r.status, json: async () => r.body }; };
}
let pass = 0, fail = 0;
const check = (n, c, info) => { if (c) { pass++; console.log("  ✅", n); } else { fail++; console.log("  ❌", n, info !== undefined ? JSON.stringify(info).slice(0, 300) : ""); } };
const V = { condition: "cataract", environment: "supermarket" };

(async () => {
  console.log("\n1) Photo + object detection");
  let h = load(SCENE, { GEMINI_API_KEY: "test-key" });
  fake({ status: 200, body: IMG_OK }, { status: 200, body: DETECT(GOOD) });
  let r = await call(h, V);
  check("returns 200 with an image", r.code === 200 && r.body.image.startsWith("data:image/png;base64,"), r);
  check("returns 6 detected objects", r.body.objects.length === 6, r.body.objects);
  const m = r.body.objects[0];
  check("boxes converted to 0–1 x/y/w/h", Math.abs(m.x - 0.1) < 1e-9 && Math.abs(m.y - 0.1) < 1e-9 && Math.abs(m.w - 0.1) < 1e-9 && Math.abs(m.h - 0.2) < 1e-9, m);
  check("labels lower-cased", m.label === "milk carton");
  check("second call sends the generated photo to the vision model", sent[1].body.contents[0].parts[0].inlineData.data === PNG);
  check("vision call asks for JSON with a schema", sent[1].body.generationConfig.responseMimeType === "application/json" && !!sent[1].body.generationConfig.responseSchema);
  check("API key only in header", sent.every(s => s.headers["x-goog-api-key"] === "test-key" && !s.url.includes("test-key")));
  const prompt = sent[0].body.contents[0].parts[0].text;
  check("photo prompt asks for a realistic photo with everyday objects", /realistic/.test(prompt) && /milk cartons/.test(prompt));
  console.log("     Photo prompt:\n     " + prompt);

  console.log("\n2) Bad detections are cleaned");
  const bad = [...GOOD, { label: "Milk carton", box_2d: [0, 0, 100, 100] }, { label: "person", box_2d: [0, 0, 500, 200] }, { label: "wall", box_2d: [0, 0, 900, 900] }, { label: "tiny", box_2d: [10, 10, 12, 12] }, { label: "x", box_2d: [1, 2] }];
  check("duplicates, people, walls, tiny and broken boxes removed", h.cleanObjects(bad).length === 6, h.cleanObjects(bad));

  console.log("\n3) Hearing scenes skip object detection");
  fake({ status: 200, body: IMG_OK });
  r = await call(h, { condition: "hearing", environment: "street" }, "1.1.1.3");
  check("one Gemini call, objects empty", r.code === 200 && sent.length === 1 && r.body.objects.length === 0, r);

  console.log("\n4) Detection fails → photo still returned, objects empty");
  fake({ status: 200, body: IMG_OK }, { status: 500, body: {} });
  r = await call(h, V, "1.1.1.4");
  check("200 with objects: [] (the site then uses the photo library)", r.code === 200 && r.body.objects.length === 0, r);

  console.log("\n5) aspectRatio rejected → retry");
  fake({ status: 400, body: {} }, { status: 200, body: IMG_OK }, { status: 200, body: DETECT(GOOD) });
  r = await call(h, V, "1.1.1.5");
  check("retry succeeds", r.code === 200 && !sent[1].body.generationConfig.imageConfig, r.code);

  console.log("\n6) Errors");
  fake({ status: 403, body: { error: { message: "API key not valid" } } });
  r = await call(h, V, "1.1.1.6"); check("wrong key → 502 without leaking details", r.code === 502 && r.body.error === "AI service error", r);
  fake(new Error("network down"));
  r = await call(h, V, "1.1.1.7"); check("network failure → 504", r.code === 504, r);
  fake();
  r = await call(h, { condition: "tremor", environment: "cafe" }); check("tremor has no scene (400)", r.code === 400, r);
  r = await call(h, { condition: "cataract", environment: "a hospital" }); check("unknown environment (400)", r.code === 400, r);
  check("Gemini never called for invalid input", sent.length === 0);
  r = await call(h, V, "1.1.1.8", "GET"); check("GET not allowed (405)", r.code === 405, r);

  console.log("\n7) Rate limit and admin key");
  const codes = []; for (let i = 0; i < 21; i++) { fake({ status: 200, body: IMG_OK }, { status: 200, body: DETECT(GOOD) }); codes.push((await call(h, V, "9.9.9.9")).code); }
  check("21st request blocked (429)", codes.slice(0, 20).every(c => c === 200) && codes[20] === 429, codes);
  h = load(SCENE, { GEMINI_API_KEY: "k", ADMIN_KEY: "secret" });
  const c2 = []; for (let i = 0; i < 22; i++) { fake({ status: 200, body: IMG_OK }, { status: 200, body: DETECT(GOOD) }); c2.push((await call(h, V, "8.8.8.8", "POST", { "x-admin-key": "secret" })).code); }
  check("admin key skips the limit (library builder)", c2.every(c => c === 200), c2);

  console.log("\n8) No key / mock mode");
  h = load(SCENE, {}); r = await call(h, V); check("no key → 503", r.code === 503, r);
  h = load(SCENE, { AI_MODE: "mock" }); fake(); r = await call(h, V);
  check("mock → placeholder photo with 8 objects, no Gemini call", r.code === 200 && r.body.objects.length === 8 && sent.length === 0, r.code);

  console.log("\n9) Speech (announcements)");
  let sp = load(SPEECH, { GEMINI_API_KEY: "k" });
  const PCM = Buffer.from(new Int16Array([0, 1000, -1000, 0]).buffer).toString("base64");
  fake({ status: 200, body: { candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: PCM } }] } }] } });
  r = await call(sp, { environment: "cafe", seed: 12345 });
  const A = require("../js/announce.js"), item = A.make("cafe", 12345);
  check("returns PCM audio and sample rate", r.code === 200 && r.body.audio === PCM && r.body.sampleRate === 24000, r);
  check("server speaks the text rebuilt from the seed", sent[0].body.contents[0].parts[0].text.endsWith(item.text));
  check("asks for AUDIO with a voice", sent[0].body.generationConfig.responseModalities[0] === "AUDIO" && !!sent[0].body.generationConfig.speechConfig);
  fake(); r = await call(sp, { environment: "cafe", text: "say something rude", seed: "x" }); check("free text / bad seed rejected (400)", r.code === 400 && sent.length === 0, r);
  sp = load(SPEECH, {}); r = await call(sp, { environment: "cafe", seed: 1 }); check("no key → 503 (browser voice used)", r.code === 503, r);
  console.log("     Example announcement: " + item.text + "  |  Q: " + item.q + " " + JSON.stringify(item.options));

  console.log(`\nResult: ${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
})();
