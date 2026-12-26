import * as db from "./db";
export type CartoonInput = { title: string; description?: string; source_url?: string; source_hash?: string; duration_s?: number; characters?: string[]; ready_for_promotion?: boolean; business?: string; external_ref?: string };
/** Idempotent: the same external_ref / source_hash / title is never added twice. */
export async function addCartoon(i: CartoonInput) {
  if (!i.title || i.title.length > 200) throw new Error("Title required (max 200 chars)");
  const dupe = (await db.list("cartoons", (c) => (i.external_ref && c.external_ref === i.external_ref) || (i.source_hash && c.source_hash === i.source_hash) || c.title === i.title))[0];
  if (dupe) { if (i.ready_for_promotion && !dupe.ready_for_promotion) await db.update("cartoons", dupe.id, { ready_for_promotion: true }); return { ...dupe, duplicate: true }; }
  const row = await db.insert("cartoons", { ...i, ready_for_promotion: !!i.ready_for_promotion, characters: i.characters ?? [] });
  if (row.ready_for_promotion) await prepareCampaign(row);
  return row;
}
/** When a cartoon becomes ready, create a campaign (once) and queue clip rendering. */
export async function prepareCampaign(cartoon: db.Row) {
  const name = cartoon.business ?? "Martana Kids Studio";
  const biz = (await db.list("businesses", (b) => b.name === name))[0] ?? (await db.insert("businesses", { name, active: true }));
  if (!(await db.list("campaigns", (c) => c.business_id === biz.id && c.kind === "all_episodes")).length)
    await db.insert("campaigns", { business_id: biz.id, kind: "all_episodes", title: "Promote all episodes", status: "active", ends_at: null, budget_usd: 0 });
  await db.insert("clips", { cartoon_id: cartoon.id, business_id: biz.id, status: "queued", reason: "marked ready for promotion", title: cartoon.title });
}
