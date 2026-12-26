"use client";
import { useRouter } from "next/navigation"; import { useState } from "react";
/** Small button that POSTs/DELETEs JSON then refreshes the page. */
export default function Act({ url, method = "POST", body, label, cls = "sec sm", confirmText }: { url: string; method?: string; body?: object; label: string; cls?: string; confirmText?: string }) {
  const r = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function go() { if (confirmText && !confirm(confirmText)) return; setBusy(true); setErr("");
    const res = await fetch(url, { method, body: body ? JSON.stringify(body) : undefined }); setBusy(false);
    if (!res.ok) setErr((await res.json().catch(() => ({}))).error ?? "Failed"); else r.refresh(); }
  return <><button className={`btn ${cls}`} disabled={busy} onClick={go}>{busy ? "…" : label}</button>{err && <span className="badge b-err">{err}</span>}</>;
}
