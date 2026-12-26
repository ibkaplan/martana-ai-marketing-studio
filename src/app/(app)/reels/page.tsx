import * as db from "@/lib/db"; import { Empty, badge } from "@/components/charts";
export default async function Page() {
  const clips = await db.list("clips", undefined, { sort: "created_at", desc: true });
  return <><div className="top"><div><h1>Smart Reels</h1><p className="sub">Original 9:16 clips, 1080×1920, full-screen with no borders. Every clip is fingerprinted so none is ever repeated.</p></div></div>
    <div className="grid g4">{clips.map((c) => <div className="card" key={c.id}>
      {c.public_url ? <video src={c.public_url} controls preload="none" poster={c.cover_url} style={{ width: "100%", aspectRatio: "9/16", objectFit: "cover", borderRadius: 12, background: "#111" }} /> : <div style={{ aspectRatio: "9/16", background: "#efeaff", borderRadius: 12, display: "grid", placeItems: "center" }} className="mut">{c.status === "queued" ? "Waiting for renderer" : "No file"}</div>}
      <p><b>{c.title}</b></p><span className={`badge ${badge(c.status)}`}>{c.status}</span>{c.segment && <span className="small mut"> {c.segment.start}s–{c.segment.end}s</span>}</div>)}</div>
    {!clips.length && <div className="card"><Empty>No Reels yet. Mark a cartoon ready for promotion in the Content Library and the renderer (worker/render.ts) will create clips.</Empty></div>}</>;
}
