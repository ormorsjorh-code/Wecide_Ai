import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Bot, Send, Sparkles, ShieldCheck, Plus, LogOut, Crown, Users } from "lucide-react";
import "./style.css";

const api = async (path, body, token) => {
  const response = await fetch(path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Ошибка запроса");
  return data;
};
function App() {
  const [token, setToken] = useState(localStorage.getItem("wecide-token") || "");
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plans, setPlans] = useState({});
  const [adminUsers, setAdminUsers] = useState([]);
  useEffect(() => { api("/api/plans").then(d => setPlans(d.plans)).catch(() => {}); }, []);
  useEffect(() => { if (token) api("/api/me", null, token).then(d => setUser(d.user)).catch(() => { localStorage.removeItem("wecide-token"); setToken(""); }); }, [token]);
  async function account(e) {
    e.preventDefault(); setError("");
    try {
      const data = await api(mode === "register" ? "/api/register" : "/api/login", { username, password });
      localStorage.setItem("wecide-token", data.token); setToken(data.token); setUser(data.user); setPassword("");
    } catch (e) { setError(e.message); }
  }
  async function send(text = input) {
    const value = text.trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user", content: value }];
    setMessages(next); setInput(""); setError(""); setBusy(true);
    try {
      const data = await api("/api/chat", { messages: next }, token);
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function loadAdmins() {
    try { const data = await api("/api/admin/users", null, token); setAdminUsers(data.users); }
    catch (e) { setError(e.message); }
  }
  async function toggleAdmin(name, enabled) {
    try { await api("/api/admin/admins", { username: name, enabled }, token); await loadAdmins(); }
    catch (e) { setError(e.message); }
  }
  function logout() { localStorage.removeItem("wecide-token"); setToken(""); setUser(null); setMessages([]); }
  if (!user) return <main className="auth-shell"><div className="auth-card"><div className="brand"><span className="brand-icon"><Bot size={22}/></span><b>WECIDE <i>AI</i></b></div><h1>{mode === "login" ? "С возвращением" : "Создать аккаунт"}</h1><p>Войди или зарегистрируйся, чтобы начать.</p><form onSubmit={account} className="auth-form"><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Логин" autoComplete="username" required/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Пароль (6–16 символов)" maxLength={16} pattern="[A-Za-z0-9._-]{6,16}" autoComplete={mode==="login"?"current-password":"new-password"} required/><button>{mode==="login"?"Войти":"Создать аккаунт"}</button></form>{error&&<div className="error">{error}</div>}<button className="text-button" onClick={()=>{setMode(mode==="login"?"register":"login");setError("");}}>{mode==="login"?"Нет аккаунта? Регистрация":"Уже есть аккаунт? Войти"}</button><p className="auth-hint">Новый аккаунт получает тариф Free. Не отправляй пароль другим людям.</p></div></main>;
  return <main className="shell"><aside className="sidebar"><div className="brand"><span className="brand-icon"><Bot size={22}/></span><b>WECIDE <i>AI</i></b></div><button className="new-chat" onClick={()=>{setMessages([]);setError("");}}><Plus size={17}/> Новый чат</button><section className="account-card"><b>{user.username}</b><span>{user.plan} · {user.role}</span></section><div className="side-note"><ShieldCheck size={17}/> Защита аккаунта включена</div>{user.role==="owner"&&<button className="new-chat" onClick={loadAdmins}><Users size={17}/> Админ-панель</button>}<button className="logout" onClick={logout}><LogOut size={16}/> Выйти</button><div className="side-bottom">WECIDE AI · Preview 0.2</div></aside><section className="main"><header><div><strong>WECIDE AI</strong><small>Твой ИИ-помощник</small></div><span className="online"><span/> {user.plan}</span></header><div className="conversation">{adminUsers.length>0&&user.role==="owner"?<div className="admin-panel"><h2><Crown/> Управление администраторами</h2>{adminUsers.map(u=><div className="admin-row" key={u.username}><span>{u.username} · {u.plan} · {u.role}</span>{u.role!=="owner"&&<button onClick={()=>toggleAdmin(u.username,u.role!=="admin")}>{u.role==="admin"?"Убрать админа":"Назначить админом"}</button>}</div>)}</div>:messages.length===0?<div className="welcome"><div className="orb"><Sparkles size={30}/></div><p className="eyebrow">WELCOME TO WECIDE</p><h1>Привет! Я <em>WECIDE AI</em>.</h1><p className="sub">Помогу с кодом, приложениями и Minecraft-проектами в рамках возможностей твоего тарифа.</p><div className="suggestions">{["Помоги создать Windows EXE-проект","Помоги сделать мод Minecraft","Объясни сложную тему простыми словами"].map(s=><button key={s} onClick={()=>send(s)}>{s}<span>↗</span></button>)}</div></div>:<div className="messages">{messages.map((m,i)=><article className={m.role} key={i}><div className="avatar">{m.role==="assistant"?<Bot size={18}/>:"Я"}</div><div><b>{m.role==="assistant"?"WECIDE AI":"Ты"}</b><p>{m.content}</p></div></article>)}{busy&&<div className="thinking">WECIDE AI думает…</div>}</div>}</div>{error&&<div className="error">{error}</div>}<div className="plan-strip">{Object.values(plans).map(p=><div key={p.label}><b>{p.label}</b><small>{p.description}</small></div>)}</div><form className="composer" onSubmit={e=>{e.preventDefault();send();}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Напиши сообщение WECIDE AI…" maxLength={8000}/><button disabled={busy||!input.trim()} aria-label="Отправить"><Send size={19}/></button></form><footer>Без троянов и вредоносного ПО. Owner-заявки: <a href="mailto:ormorsjorh@gmail.com">ormorsjorh@gmail.com</a>. Возможности зависят от тарифа и подключённого AI API.</footer></section></main>;
}
createRoot(document.getElementById("root")).render(<App/>);
