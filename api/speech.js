// Vercel serverless function: POST /api/speech  { environment, seed }
// Rebuilds the announcement text from (environment, seed) with the shared generator, so only our own
// announcements can be spoken, then asks a Gemini TTS model to read it. Returns raw 16-bit PCM (base64)
// that the browser filters with the hearing-loss simulation.
// Env vars: GEMINI_API_KEY, GEMINI_TTS_MODEL (optional), AI_MODE=mock

const Announce = require("../js/announce.js");
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
const VOICES = { supermarket: "Kore", cafe: "Puck", classroom: "Charon", street: "Aoede" };

const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 60 * 60 * 1000, max = 60;
  const arr = (hits.get(ip) || []).filter(t => now - t < win);
  arr.push(now); hits.set(ip, arr);
  return arr.length > max;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const { environment } = b || {};
  const seed = Number(b && b.seed);
  if (!VOICES[environment] || !Number.isInteger(seed) || seed < 0 || seed > 2 ** 31) return res.status(400).json({ error: "Invalid request" });
  if (process.env.AI_MODE === "mock" || !process.env.GEMINI_API_KEY) return res.status(503).json({ error: "Speech service not configured" });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "Too many requests" });

  const item = Announce.make(environment, seed);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 30000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(TTS_MODEL)}:generateContent`, {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Read this public announcement in a clear, natural, calm voice: ${item.text}` }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[environment] } } } },
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status !== 200) { console.error("TTS error", r.status, JSON.stringify(data).slice(0, 300)); return res.status(502).json({ error: "Speech service error" }); }
    const inline = (data?.candidates?.[0]?.content?.parts || []).map(p => p.inlineData || p.inline_data).find(Boolean);
    if (!inline?.data) return res.status(502).json({ error: "No audio returned" });
    const mime = inline.mimeType || inline.mime_type || "audio/L16;rate=24000";
    const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
    return res.status(200).json({ audio: inline.data, sampleRate: rate, model: TTS_MODEL });
  } catch (e) {
    console.error("TTS failed", e.message);
    return res.status(504).json({ error: "Speech service timeout" });
  } finally { clearTimeout(t); }
};
