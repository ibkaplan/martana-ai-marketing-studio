import * as db from "@/lib/db"; import { addCartoon } from "@/lib/library"; import { revalidatePath } from "next/cache"; import { Empty } from "@/components/charts";
export default async function Page() {
  async function add(fd: FormData) { "use server"; await addCartoon({ title: String(fd.get("title") ?? "").trim(), source_url: String(fd.get("url") ?? "") || undefined, description: String(fd.get("description") ?? ""), ready_for_promotion: fd.get("ready") === "on" }); revalidatePath("/library"); }
  async function mark(fd: FormData) { "use server"; const id = String(fd.get("id")); const c = await db.get("cartoons", id); if (!c) return; const { prepareCampaign } = await import("@/lib/library"); await db.update("cartoons", id, { ready_for_promotion: true }); await prepareCampaign(c); revalidatePath("/library"); }
  const items = await db.list("cartoons", undefined, { sort: "created_at", desc: true }); const posts = await db.list("posts");
  return <><div className="top"><div><h1>Content Library</h1><p className="sub">Cartoons from Martana AI Studio. Marking one “ready” prepares a campaign automatically.</p></div></div>
    <div className="grid g2"><div className="card"><table><thead><tr><th>Cartoon</th><th>Status</th><th>Posts</th></tr></thead><tbody>
      {items.map((c) => <tr key={c.id}><td><b>{c.title}</b><div className="small mut">{c.source_url}</div></td><td>{c.ready_for_promotion ? <span className="badge b-ok">ready for promotion</span> : <form action={mark}><input type="hidden" name="id" value={c.id} /><button className="btn sm sec">Mark ready</button></form>}</td>
        <td>{posts.filter((p) => p.status === "published").length}</td></tr>)}</tbody></table>{!items.length && <Empty>No cartoons yet. Add one →, or run <code>npm run sync-studio</code> on your Mac.</Empty>}</div>
      <form action={add} className="card grid"><h2>Add a cartoon</h2><input name="title" placeholder="Title, e.g. Mariza and the Butterfly" required /><input name="url" placeholder="Public HTTPS video URL (optional)" /><textarea name="description" placeholder="Description" rows={3} />
        <label className="row"><input type="checkbox" name="ready" style={{ width: "auto" }} /> Ready for promotion</label><button className="btn">Add to library</button></form></div></>;
}
