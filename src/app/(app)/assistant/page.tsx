import Chat from "@/components/Chat"; import * as db from "@/lib/db"; import { Empty, badge } from "@/components/charts"; import Link from "next/link";
export default async function Page() {
  const [posts, conns, camps] = await Promise.all([db.list("posts"), db.list("connections"), db.list("campaigns", (c) => c.status === "active")]);
  const pending = posts.filter((p) => p.status === "needs_approval"); const errs = conns.filter((c) => c.status === "needs_reconnect");
  const views = posts.reduce((s, p) => s + (p.metrics?.views ?? 0), 0);
  return <><div className="top"><div><h1>AI Marketing Assistant</h1><p className="sub">Speak or type in English or Russian. Campaigns run with no end date.</p></div></div>
    <div className="grid g4" style={{ marginBottom: 16 }}>
      <div className="card stat s1"><div className="n">{camps.length}</div><div className="l">Active campaigns</div></div>
      <div className="card stat s2"><div className="n">{posts.filter((p) => p.status === "published").length}</div><div className="l">Published</div></div>
      <div className="card stat s3"><div className="n">{views}</div><div className="l">Views</div></div>
      <div className="card stat s4"><div className="n">{pending.length}</div><div className="l">Need your approval</div></div></div>
    <div className="grid g2"><Chat />
      <div className="grid"><div className="card"><h2>Needs attention</h2>
        {!pending.length && !errs.length && <Empty>Nothing needs attention.</Empty>}
        {pending.slice(0, 5).map((p) => <div key={p.id} className="row small"><span className="badge b-warn">approve</span><span className="grow">{p.title} → {p.platform}</span></div>)}
        {pending.length > 0 && <p><Link href="/calendar" className="btn sm">Review posts</Link></p>}
        {errs.map((c) => <div key={c.id} className="row small"><span className={`badge ${badge(c.status)}`}>reconnect</span> {c.account_name}: {c.last_error}</div>)}</div>
        <div className="card"><h2>Recent activity</h2>{(await db.list("activity", undefined, { sort: "created_at", desc: true, limit: 6 })).map((a) => <div key={a.id} className="small"><span className={`badge ${a.kind === "error" ? "b-err" : ""}`}>{a.kind}</span> {a.message}</div>)}</div></div></div></>;
}
