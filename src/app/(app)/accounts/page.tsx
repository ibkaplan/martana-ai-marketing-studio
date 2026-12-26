import * as db from "@/lib/db"; import { PLATFORMS, PLATFORM_IDS, credsConfigured } from "@/lib/platforms"; import Act from "@/components/Act"; import { badge } from "@/components/charts";
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; connected?: string }> }) {
  const q = await searchParams; const conns = await db.list("connections", (c) => c.status !== "disconnected");
  return <><div className="top"><div><h1>Connected Accounts</h1><p className="sub">Official OAuth only. Passwords are never stored; tokens are AES-256-GCM encrypted and refreshed automatically where the platform allows.</p></div></div>
    {q.error && <div className="banner err">{q.error}</div>}{q.connected && <div className="banner ok">Connected {q.connected}.</div>}
    <div className="grid g3">{PLATFORM_IDS.map((id) => { const p = PLATFORMS[id]; const mine = conns.filter((c) => c.platform === id); const ok = credsConfigured(id);
      return <div className="card" key={id}><div className="row"><h2 className="grow">{p.name}</h2>
        <span className={`badge ${mine.length ? "b-ok" : ok ? "" : "b-warn"}`}>{mine.length ? "connected" : ok ? "ready to connect" : "needs app credentials"}</span></div>
        {mine.map((c) => <div key={c.id} className="row small" style={{ margin: "6px 0" }}><span className="grow">{c.account_name}</span><span className={`badge ${badge(c.status)}`}>{c.status}</span>
          {c.expires_at && <span className="mut">exp {String(c.expires_at).slice(0, 10)}</span>}<Act url={`/api/connections/${c.id}`} method="DELETE" label="Disconnect" confirmText="Disconnect and delete stored tokens?" />
          {c.last_error && <div className="banner err" style={{ width: "100%" }}>{c.last_error}</div>}</div>)}
        <p className="small mut"><b>Formats:</b> {p.formats.join(", ")}<br /><b>Platform rules:</b> {p.approvalNote}</p>
        <p><a className="btn" href={`/api/connect/${id}/start`}>{mine.length ? "Connect another" : "Connect Account"}</a> <a className="small" href={p.docs} target="_blank">API docs ↗</a></p>
        {!ok && <p className="small mut">Add {p.envKeys.join(" and ")} in Vercel environment variables, then click Connect.</p>}</div>; })}
      <div className="card"><h2>Facebook Groups & communities</h2><p className="small mut">No official API lets apps post to groups, so Martana prepares text for you to publish manually (see Audience Discovery). It never bypasses restrictions.</p></div></div></>;
}
