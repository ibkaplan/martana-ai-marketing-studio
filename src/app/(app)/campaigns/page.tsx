import * as db from "@/lib/db"; import Act from "@/components/Act"; import { Empty, badge } from "@/components/charts";
export default async function Page() {
  const camps = await db.list("campaigns", (c) => c.status !== "archived"); const biz = await db.list("businesses"); const posts = await db.list("posts");
  return <><div className="top"><div><h1>Active Campaigns</h1><p className="sub">Campaigns have no expiry. Pause or archive any one individually.</p></div></div>
    {!camps.length && <div className="card"><Empty>No campaigns yet. Ask the assistant: “Promote all Mariza and Friends episodes continuously”.</Empty></div>}
    <div className="grid g2">{camps.map((c) => { const mine = posts.filter((p) => p.campaign_id === c.id);
      return <div className="card" key={c.id}><div className="row"><h2 className="grow">{c.title}</h2><span className={`badge ${badge(c.status)}`}>{c.status}</span></div>
        <p className="small mut">{biz.find((b) => b.id === c.business_id)?.name} · no end date · budget ${Number(c.budget_usd ?? 0).toFixed(2)}</p>
        <p className="small">{mine.filter((p) => p.status === "published").length} published · {mine.filter((p) => ["scheduled", "needs_approval", "retry"].includes(p.status)).length} queued · {mine.filter((p) => p.status === "failed").length} failed</p>
        <div className="row">{c.status === "active" ? <Act url={`/api/campaigns/${c.id}`} body={{ status: "paused" }} label="Pause" /> : <Act url={`/api/campaigns/${c.id}`} body={{ status: "active" }} label="Resume" cls="green sm" />}
          <Act url={`/api/campaigns/${c.id}`} body={{ status: "archived" }} label="Archive" confirmText="Archive this campaign?" /></div></div>; })}</div></>;
}
