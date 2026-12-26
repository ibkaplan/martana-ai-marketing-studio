import * as db from "@/lib/db"; import Act from "@/components/Act"; import { badge } from "@/components/charts";
export default async function Page() {
  const posts = await db.list("posts", undefined, { sort: "scheduled_for" }); const s = await db.getSettings();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const pending = posts.filter((p) => p.status === "needs_approval");
  return <><div className="top"><div><h1>Publishing Calendar</h1><p className="sub">Mode: <b>{s.mode === "approval" ? "Approval Mode" : "Automatic Mode"}</b> (change in Settings).</p></div></div>
    <div className="card" style={{ marginBottom: 16 }}><h2>Waiting for your approval ({pending.length})</h2>
      {!pending.length && <p className="mut">Nothing to approve.</p>}
      {pending.map((p) => <div key={p.id} className="row" style={{ borderTop: "1px solid var(--line)", padding: "10px 0" }}><div className="grow"><b>{p.title}</b> <span className="badge">{p.platform}</span><div className="small mut">{p.caption} {(p.hashtags ?? []).join(" ")}</div></div>
        <Act url={`/api/posts/${p.id}`} body={{ action: "approve" }} label="Approve & publish" cls="green sm" /><Act url={`/api/posts/${p.id}`} body={{ action: "reject" }} label="Reject" /></div>)}</div>
    <div className="cal">{days.map((d) => <div className="d" key={d}><b>{d.slice(5)}</b>{posts.filter((p) => String(p.scheduled_for).startsWith(d)).map((p) => <div key={p.id} className="p" title={`${p.title} (${p.status})`}>{p.platform}: {p.title}</div>)}</div>)}</div>
    <div className="card" style={{ marginTop: 16 }}><h2>History</h2><table><thead><tr><th>When</th><th>Platform</th><th>Title</th><th>Status</th></tr></thead><tbody>
      {posts.filter((p) => ["published", "failed", "retry", "skipped_duplicate"].includes(p.status)).slice(-30).reverse().map((p) => <tr key={p.id}><td>{String(p.published_at ?? p.scheduled_for).slice(0, 16).replace("T", " ")}</td><td>{p.platform}</td><td>{p.title}{p.error && <div className="small" style={{ color: "var(--r)" }}>{p.error}</div>}{p.note && <div className="small mut">{p.note}</div>}</td><td><span className={`badge ${badge(p.status)}`}>{p.status}{p.visibility === "private_until_approved" ? " (private)" : ""}</span></td></tr>)}</tbody></table></div></>;
}
