import * as db from "@/lib/db"; import Act from "@/components/Act";
import { revalidatePath } from "next/cache";
const DEFAULTS = [["Martana Kids Studio", "Mariza and Friends animated series for children ages 2–6"], ["LifeJoy", "Wellness platform"], ["Martana Pet Spa", "Pet spa & grooming"]];
export default async function Page() {
  async function add(fd: FormData) { "use server"; const name = String(fd.get("name") ?? "").trim(); if (!name) return;
    if (!(await db.list("businesses", (b) => b.name === name)).length) await db.insert("businesses", { name, description: String(fd.get("description") ?? ""), active: true }); revalidatePath("/businesses"); }
  async function seed() { "use server"; for (const [name, description] of DEFAULTS) if (!(await db.list("businesses", (b) => b.name === name)).length) await db.insert("businesses", { name, description, active: true }); revalidatePath("/businesses"); }
  const biz = await db.list("businesses"); const camps = await db.list("campaigns");
  return <><div className="top"><div><h1>My Businesses</h1><p className="sub">Each business gets its own campaigns and voice.</p></div>{!biz.length && <form action={seed}><button className="btn">Add Kids Studio, LifeJoy & Pet Spa</button></form>}</div>
    <div className="grid g3">{biz.map((b) => <div className="card" key={b.id}><h2>{b.name}</h2><p className="mut small">{b.description}</p><span className="badge">{camps.filter((c) => c.business_id === b.id && c.status === "active").length} active campaigns</span></div>)}
      <form action={add} className="card grid"><h2>Add business</h2><input name="name" placeholder="Name" required /><input name="description" placeholder="Short description" /><button className="btn">Add</button></form></div></>;
}
