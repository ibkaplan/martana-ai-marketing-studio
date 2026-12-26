import * as db from "@/lib/db"; import { Empty } from "@/components/charts";
export default async function Page() {
  const a = await db.list("audiences");
  return <><div className="top"><div><h1>Audience Discovery</h1><p className="sub">Relevant audiences and communities for organic reach. No mass messaging, no fake engagement.</p></div></div>
    {!a.length && <div className="card"><Empty>Ask the assistant: “Find relevant audiences of parents with children ages 2–6”.</Empty></div>}
    <div className="grid g3">{a.map((x) => <div className="card" key={x.id}><h2>{x.name}</h2><span className="badge">{x.kind}</span><p className="small">{x.where}</p><p className="small mut">{(x.hashtags ?? []).join(" ")}</p>
      {x.kind === "community" && <p className="small banner warn">Manual posting only: copy a prepared post and share it yourself, following the group's rules.</p>}</div>)}</div></>;
}
