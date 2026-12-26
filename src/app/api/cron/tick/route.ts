import { bearerOk } from "@/lib/auth";
import { tick } from "@/lib/pipeline";
import { planPosts } from "@/lib/planner";
import * as db from "@/lib/db";
export const maxDuration = 300;
/** Vercel Cron (every 15 min) sends Authorization: Bearer $CRON_SECRET. */
export async function GET(req: Request) {
  if (!bearerOk(req, "CRON_SECRET")) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try { const planned = await planPosts(); const r = await tick(); await db.insert("activity", { kind: "info", message: "Cron tick", meta: { planned, ...r } }); return Response.json({ planned, ...r }); }
  catch (e: any) { await db.log("error", `Cron failed: ${e.message}`); return Response.json({ error: e.message }, { status: 500 }); }
}
