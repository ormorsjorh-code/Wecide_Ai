import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

dotenv.config();
const scrypt = promisify(scryptCallback);
const app = express();
const port = Number(process.env.PORT || 8787);
const dataDir = process.env.DATA_DIR || "./data";
const usersFile = path.join(dataDir, "users.json");
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173").split(",").map(v => v.trim()).filter(Boolean);
const plans = {
  Free: { label: "Free", allowed: [".exe"], description: "Создание и помощь с Windows EXE-проектами." },
  Pro: { label: "Pro", allowed: [".exe", "Minecraft mods"], description: "Всё из Free и безопасные моды Minecraft." },
  Maks: { label: "Maks", allowed: ["all except .apk"], description: "Все разрешённые типы проектов, кроме APK." },
  Owner: { label: "Owner", allowed: ["all permitted"], description: "Полный доступ к разрешённым возможностям WECIDE AI." }
};
const sessions = new Map();
let users = [];
const cleanName = value => typeof value === "string" && /^[A-Za-z0-9_.-]{3,24}$/.test(value);
const validPassword = value => typeof value === "string" && /^[A-Za-z0-9._-]{6,16}$/.test(value);
const safeUser = user => ({ username: user.username, plan: user.plan, role: user.role, createdAt: user.createdAt });
async function saveUsers() { await mkdir(dataDir, { recursive: true }); await writeFile(usersFile, JSON.stringify(users, null, 2), { mode: 0o600 }); }
async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const key = await scrypt(password, salt, 64);
  return { salt, hash: Buffer.from(key).toString("hex") };
}
async function verifyPassword(password, user) {
  const key = Buffer.from(await scrypt(password, user.salt, 64));
  const expected = Buffer.from(user.hash, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}
async function init() {
  try { users = JSON.parse(await readFile(usersFile, "utf8")); } catch { users = []; }
  if (!users.some(u => u.username.toLowerCase() === "wecideofficall") && process.env.WECIDE_BOOTSTRAP_PASSWORD) {
    const credentials = await hashPassword(process.env.WECIDE_BOOTSTRAP_PASSWORD);
    users.push({ username: "WecideOficall", ...credentials, plan: "Owner", role: "owner", createdAt: new Date().toISOString() });
    await saveUsers();
  }
}
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error("Origin is not allowed by WECIDE AI."));
} }));
app.use(express.json({ limit: "64kb" }));
function auth(req, res, next) {
  const token = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const username = sessions.get(token);
  const user = users.find(u => u.username === username);
  if (!user) return res.status(401).json({ error: "Войдите в аккаунт." });
  req.user = user; next();
}
function ownerOnly(req, res, next) {
  if (req.user.role !== "owner") return res.status(403).json({ error: "Только Owner может управлять администраторами." });
  next();
}
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "WECIDE AI", configured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL) }));
app.get("/api/plans", (_req, res) => res.json({ plans, ownerContact: "ormorsjorh@gmail.com" }));
app.post("/api/register", async (req, res) => {
  const { username, password } = req.body || {};
  if (!cleanName(username) || !validPassword(password)) return res.status(400).json({ error: "Логин: 3–24 символа (буквы, цифры, _, ., -). Пароль: 6–16 символов (латинские буквы, цифры, точка, дефис, подчёркивание)." });
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) return res.status(409).json({ error: "Такой логин уже занят." });
  const credentials = await hashPassword(password);
  const user = { username, ...credentials, plan: "Free", role: "user", createdAt: new Date().toISOString() };
  users.push(user); await saveUsers();
  const token = randomBytes(32).toString("hex"); sessions.set(token, user.username);
  res.status(201).json({ token, user: safeUser(user) });
});
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body || {};
  const user = users.find(u => u.username.toLowerCase() === String(username || "").toLowerCase());
  if (!user || typeof password !== "string" || !(await verifyPassword(password, user))) return res.status(401).json({ error: "Неверный логин или пароль." });
  const token = randomBytes(32).toString("hex"); sessions.set(token, user.username);
  res.json({ token, user: safeUser(user) });
});
app.get("/api/me", auth, (req, res) => res.json({ user: safeUser(req.user) }));
app.post("/api/logout", auth, (req, res) => {
  const token = req.get("authorization").replace(/^Bearer\s+/i, ""); sessions.delete(token); res.json({ ok: true });
});
app.get("/api/admin/users", auth, ownerOnly, (_req, res) => res.json({ users: users.map(safeUser) }));
app.post("/api/admin/admins", auth, ownerOnly, async (req, res) => {
  const { username, enabled } = req.body || {};
  const target = users.find(u => u.username.toLowerCase() === String(username || "").toLowerCase());
  if (!target) return res.status(404).json({ error: "Аккаунт не найден." });
  if (target.role === "owner") return res.status(400).json({ error: "Нельзя изменить главного Owner." });
  target.role = enabled === true ? "admin" : "user"; target.plan = enabled === true ? "Owner" : "Free"; await saveUsers();
  res.json({ user: safeUser(target) });
});
app.post("/api/chat", auth, async (req, res) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) return res.status(400).json({ error: "messages must contain 1–40 messages." });
  const safeMessages = [];
  for (const item of messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 8000) return res.status(400).json({ error: "Invalid message." });
    safeMessages.push({ role: item.role, content: item.content });
  }
  const latestUserText = safeMessages.filter(m => m.role === "user").at(-1)?.content || "";
  const asksToCreate = /\\b(create|build|make|generate|сделай|создай|собери|напиши|разработай)\\b/i.test(latestUserText);
  const wantsApk = /\\.apk\\b|\\b(apk|android application|android app|андроид-приложени|apk-файл)\\b/i.test(latestUserText);
  const wantsMinecraftMod = /\\b(minecraft|майнкрафт)\\b/i.test(latestUserText) && /\\b(mod|мод|addon|аддон|behavior pack)\\b/i.test(latestUserText);
  const wantsExe = /\\.exe\\b|\\b(exe|windows application|windows app|виндовс-приложени)\\b/i.test(latestUserText);
  if (asksToCreate && wantsApk && req.user.plan !== "Owner") return res.status(403).json({ error: "Создание APK недоступно на тарифах Free, Pro и Maks." });
  if (asksToCreate && req.user.plan === "Free" && !wantsExe) return res.status(403).json({ error: "Тариф Free позволяет создавать только .exe-проекты. Для модов Minecraft нужен Pro." });
  if (asksToCreate && req.user.plan === "Pro" && !wantsExe && !wantsMinecraftMod) return res.status(403).json({ error: "Тариф Pro позволяет создавать .exe и моды Minecraft. Для остальных проектов нужен Maks." });
  const { AI_API_KEY, AI_BASE_URL, AI_MODEL } = process.env;
  if (!AI_API_KEY || !AI_MODEL) return res.status(503).json({ error: "AI provider is not configured. Set AI_API_KEY and AI_MODEL on the server." });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const base = (AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const upstream = await fetch(base + "/chat/completions", {
      method: "POST", signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${AI_API_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages: safeMessages, temperature: 0.7 })
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(502).json({ error: payload?.error?.message || `AI provider returned HTTP ${upstream.status}.` });
    const reply = payload?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return res.status(502).json({ error: "AI provider returned an empty response." });
    res.json({ reply });
  } catch (error) {
    res.status(502).json({ error: error.name === "AbortError" ? "AI request timed out." : "Could not reach the AI provider." });
  } finally { clearTimeout(timeout); }
});
await init();
app.listen(port, "0.0.0.0", () => console.log(`WECIDE AI server listening on ${port}`));
