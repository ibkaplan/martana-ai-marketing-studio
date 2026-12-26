import { owner } from "@/lib/guard";
import * as db from "@/lib/db";
export const POST = (req: Request) => owner(async () => {
  const b = await req.json(); const p: Partial<db.Settings> = {};
  if (typeof b.paused === "boolean") p.paused = b.paused;
  if (b.mode === "approval" || b.mode === "automatic") p.mode = b.mode;
  if (Array.isArray(b.autoCategories)) p.autoCategories = b.autoCategories.map(String).slice(0, 20);
  if (b.language === "en" || b.language === "ru") p.language = b.language;
  if (typeof b.timezone === "string") p.timezone = b.timezone.slice(0, 64);
  // Budget is never raised silently: only an explicit confirmed value from the budget page.
  if (typeof b.budgetUsd === "number" && b.budgetUsd >= 0 && b.confirmBudget === true) p.budgetUsd = b.budgetUsd;
  await db.saveSettings(p); await db.log("info", "Settings changed", p as any); return { ok: true };
});
