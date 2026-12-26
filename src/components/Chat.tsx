"use client";
import { useRef, useState } from "react";
type M = { who: "me" | "ai"; text: string };
const CHIPS = ["Promote my new cartoon", "Promote all Mariza and Friends episodes continuously", "Create new promotional Reels", "Find relevant audiences of parents with children ages 2–6", "Promote LifeJoy", "Show me my marketing results",
  "Продвигай мой новый мультфильм", "Создай новые рилсы", "Покажи результаты"];
export default function Chat() {
  const [msgs, setMsgs] = useState<M[]>([{ who: "ai", text: "Hi! Type or speak a command in English or Russian. I only use organic promotion; the ad budget is $0.00." }]);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [lang, setLang] = useState("en-US"); const [rec, setRec] = useState(false);
  const recRef = useRef<any>(null);
  async function send(t: string) {
    if (!t.trim()) return; setMsgs((m) => [...m, { who: "me", text: t }]); setText(""); setBusy(true);
    const r = await fetch("/api/assistant", { method: "POST", body: JSON.stringify({ text: t }) }); const j = await r.json(); setBusy(false);
    setMsgs((m) => [...m, { who: "ai", text: r.ok ? j.reply : `Error: ${j.error}` }]);
  }
  function voice() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setMsgs((m) => [...m, { who: "ai", text: "Voice input isn't supported in this browser. Use Chrome, Edge or Safari, or type your command." }]); return; }
    if (rec) { recRef.current?.stop(); return; }
    const s = new SR(); s.lang = lang; s.interimResults = false; recRef.current = s; setRec(true);
    s.onresult = (e: any) => send(e.results[0][0].transcript); s.onend = () => setRec(false); s.onerror = () => setRec(false); s.start();
  }
  return <div className="card"><div className="chat">{msgs.map((m, i) => <div key={i} className={`msg ${m.who}`}>{m.text}</div>)}{busy && <div className="msg ai">…</div>}</div>
    <div className="chips">{CHIPS.map((c) => <span key={c} className="chip" onClick={() => send(c)}>{c}</span>)}</div>
    <form className="row" onSubmit={(e) => { e.preventDefault(); send(text); }}>
      <input className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a command… / Введите команду…" />
      <select style={{ width: 120 }} value={lang} onChange={(e) => setLang(e.target.value)}><option value="en-US">🎤 English</option><option value="ru-RU">🎤 Русский</option></select>
      <button type="button" className={`btn ${rec ? "red" : "sec"}`} onClick={voice}>{rec ? "● Listening" : "🎤 Speak"}</button><button className="btn">Send</button></form></div>;
}
