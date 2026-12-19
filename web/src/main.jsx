import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Bot, Send, Sparkles, ShieldCheck, Menu, Plus } from "lucide-react";
import "./style.css";

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(text = input) {
    const value = text.trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user", content: value }];
    setMessages(next); setInput(""); setError(""); setBusy(true);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <main className="shell"><aside className="sidebar"><div className="brand"><span className="brand-icon"><Bot size={22}/></span><b>WECIDE <i>AI</i></b></div><button className="new-chat" onClick={() => {setMessages([]);setError("");}}><Plus size={17}/> Новый чат</button><div className="side-note"><ShieldCheck size={17}/> API-ключ хранится на сервере</div><div className="side-bottom">WECIDE AI · Preview 0.1</div></aside><section className="main"><header><button className="mobile-menu" aria-label="Меню"><Menu/></button><div><strong>WECIDE AI</strong><small>Твой ИИ-помощник</small></div><span className="online"><span/> API assistant</span></header><div className="conversation">{messages.length === 0 ? <div className="welcome"><div className="orb"><Sparkles size={30}/></div><p className="eyebrow">WELCOME TO WECIDE</p><h1>Привет! Я <em>WECIDE AI</em>.</h1><p className="sub">Помогу разобраться в идеях, коде и проектах. С чего начнём?</p><div className="suggestions">{["Помоги создать Android-приложение","Объясни сложную тему простыми словами","Помоги найти ошибку в коде"].map(s=><button key={s} onClick={()=>send(s)}>{s}<span>↗</span></button>)}</div></div> : <div className="messages">{messages.map((m,i)=><article className={m.role} key={i}><div className="avatar">{m.role==="assistant"?<Bot size={18}/>: "Я"}</div><div><b>{m.role==="assistant"?"WECIDE AI":"Ты"}</b><p>{m.content}</p></div></article>)}{busy&&<div className="thinking">WECIDE AI думает…</div>}</div>}</div>{error&&<div className="error">{error}</div>}<form className="composer" onSubmit={e=>{e.preventDefault();send();}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Напиши сообщение WECIDE AI…" maxLength={8000}/><button disabled={busy||!input.trim()} aria-label="Отправить"><Send size={19}/></button></form><footer>WECIDE AI может ошибаться. Проверяй важную информацию.</footer></section></main>;
}

createRoot(document.getElementById("root")).render(<App/>);
