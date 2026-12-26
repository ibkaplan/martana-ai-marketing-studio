"use client";
import { useState } from "react";
export default function Login() {
  const [pw, setPw] = useState(""); const [err, setErr] = useState("");
  async function go(e: React.FormEvent) { e.preventDefault(); const r = await fetch("/api/auth/login", { method: "POST", body: JSON.stringify({ password: pw }) });
    if (r.ok) location.href = "/assistant"; else setErr("Wrong password"); }
  return <div className="login"><form className="card grid" onSubmit={go}><h1>Martana AI<br/>Marketing Studio</h1><p className="sub">Owner sign-in</p>
    <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
    {err && <div className="banner err">{err}</div>}<button className="btn">Sign in</button></form></div>;
}
