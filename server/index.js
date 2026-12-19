import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 8787);
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin is not allowed by WECIDE AI."));
} }));
app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "WECIDE AI", configured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL) }));

app.post("/api/chat", async (req, res) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) {
    return res.status(400).json({ error: "messages must be an array containing 1–40 messages." });
  }
  const safeMessages = [];
  for (const item of messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 8000) {
      return res.status(400).json({ error: "Each message needs a valid user/assistant role and 1–8000 characters of text." });
    }
    safeMessages.push({ role: item.role, content: item.content });
  }
  const { AI_API_KEY, AI_BASE_URL, AI_MODEL } = process.env;
  if (!AI_API_KEY || !AI_MODEL) return res.status(503).json({ error: "AI provider is not configured. Set AI_API_KEY and AI_MODEL on the server." });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const base = (AI_BASE_URL || "https://api.openai.com/v1").replace(/\\/+$/, "");
    const upstream = await fetch(base + "/chat/completions", {
      method: "POST", signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${AI_API_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages: safeMessages, temperature: 0.7 })
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(502).json({ error: payload?.error?.message || `AI provider returned HTTP ${upstream.status}.` });
    const reply = payload?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return res.status(502).json({ error: "AI provider returned an empty response." });
    return res.json({ reply });
  } catch (error) {
    const message = error.name === "AbortError" ? "AI request timed out." : "Could not reach the AI provider.";
    return res.status(502).json({ error: message });
  } finally { clearTimeout(timeout); }
});

app.listen(port, "0.0.0.0", () => console.log(`WECIDE AI server listening on ${port}`));
