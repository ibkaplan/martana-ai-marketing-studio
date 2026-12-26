import * as db from "@/lib/db"; import { Empty } from "@/components/charts";
export default async function Page() {
  const act = await db.list("activity", undefined, { sort: "created_at", desc: true, limit: 80 }); const posts = await db.list("posts");
  const today = new Date().toISOString().slice(0, 10); const t = posts.filter((p) => String(p.published_at).startsWith(today));
  return <><div className="top"><div><h1>Daily Reports</h1><p className="sub">Today: {t.length} published · {posts.filter((p) => p.status === "failed").length} failed overall · {posts.filter((p) => p.status === "needs_approval").length} awaiting approval</p></div></div>
    <div className="card"><h2>Activity log</h2>{!act.length && <Empty>No activity yet.</Empty>}<table><tbody>{act.map((a) => <tr key={a.id}><td className="small mut" style={{ width: 150 }}>{String(a.created_at).slice(0, 16).replace("T", " ")}</td><td><span className={`badge ${a.kind === "error" ? "b-err" : a.kind === "warn" ? "b-warn" : ""}`}>{a.kind}</span></td><td>{a.message}</td></tr>)}</tbody></table></div></>;
}
