// Vercel serverless function: POST /api/feedback
// Receives survey answers and pilot requests. If FEEDBACK_WEBHOOK_URL is set (e.g. a Google Apps Script
// web app bound to a Google Sheet), the entry is forwarded there; it is always written to the function log.

const ALLOWED_TYPES = new Set(["feedback", "pilot"]);

function clean(v, max = 1000) {
  if (v == null) return "";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 2000);
  return String(v).slice(0, max);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  if (!b || !ALLOWED_TYPES.has(b.type)) return res.status(400).json({ error: "Invalid payload" });

  const entry = {};
  Object.keys(b).slice(0, 25).forEach(k => { entry[clean(k, 40)] = clean(b[k]); });
  entry.receivedAt = new Date().toISOString();

  console.log("SV_ENTRY", JSON.stringify(entry));

  const hook = process.env.FEEDBACK_WEBHOOK_URL;
  if (hook) {
    try {
      await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) });
    } catch (e) {
      console.error("Webhook failed", e.message);
    }
  }
  return res.status(200).json({ ok: true });
};
