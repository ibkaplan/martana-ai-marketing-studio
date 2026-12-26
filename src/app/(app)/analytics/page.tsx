import * as db from "@/lib/db"; import { Bars, Labels, Empty } from "@/components/charts";
export default async function Page() {
  const posts = (await db.list("posts", (p) => p.status === "published")); const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(today); d.setUTCDate(d.getUTCDate() - 13 + i); return d.toISOString().slice(0, 10); });
  const series = days.map((d) => ({ label: d.slice(8), value: posts.filter((p) => String(p.published_at).startsWith(d)).reduce((s, p) => s + (p.metrics?.views ?? 0), 0) }));
  const eng = days.map((d) => ({ label: d.slice(8), value: posts.filter((p) => String(p.published_at).startsWith(d)).reduce((s, p) => s + (p.metrics?.likes ?? 0) + (p.metrics?.comments ?? 0), 0) }));
  const byPlat = Object.entries(posts.reduce((m: Record<string, number>, p) => ((m[p.platform] = (m[p.platform] ?? 0) + (p.metrics?.views ?? 0)), m), {})).map(([label, value]) => ({ label, value }));
  return <><div className="top"><div><h1>Growth Analytics</h1><p className="sub">Real metrics from each platform's official analytics API. Empty until posts are published and synced.</p></div></div>
    {!posts.length && <div className="banner warn">No published posts yet, so there is nothing to chart. Numbers are never invented.</div>}
    <div className="grid g2"><div className="card"><h2>Views (14 days)</h2><Bars data={series} /><Labels data={series} /></div><div className="card"><h2>Likes + comments</h2><Bars data={eng} color="#ff5fa2" /><Labels data={eng} /></div>
      <div className="card"><h2>Views by platform</h2>{byPlat.length ? <Bars data={byPlat} color="#12b886" /> : <Empty>No data yet.</Empty>}<Labels data={byPlat} /></div>
      <div className="card"><h2>Top posts</h2>{posts.sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0)).slice(0, 5).map((p) => <div className="small" key={p.id}>{p.title} · {p.platform} · {p.metrics?.views ?? 0} views</div>)}</div></div></>;
}
