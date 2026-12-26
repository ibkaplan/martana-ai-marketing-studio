import { cookies } from "next/headers";
import { isOwner } from "@/lib/auth";
import { completeOAuth, type PlatformId } from "@/lib/platforms";
import * as db from "@/lib/db";
export async function GET(req: Request) {
  const u = new URL(req.url); const back = (q: string) => Response.redirect(new URL(`/accounts?${q}`, u));
  if (!(await isOwner())) return new Response("Not signed in", { status: 401 });
  const state = u.searchParams.get("state") ?? ""; const saved = (await cookies()).get("mm_oauth_state")?.value;
  (await cookies()).delete("mm_oauth_state");
  if (!saved || saved !== state) return back("error=" + encodeURIComponent("Security check failed (state mismatch). Please try Connect again."));
  const err = u.searchParams.get("error_description") || u.searchParams.get("error"); if (err) return back("error=" + encodeURIComponent(err));
  const code = u.searchParams.get("code"); if (!code) return back("error=missing_code");
  const id = state.split(".")[0] as PlatformId;
  try { const rows = await completeOAuth(id, code); await db.log("info", `Connected ${id}: ${rows.map((r) => r.account_name).join(", ")}`); return back("connected=" + id); }
  catch (e: any) { await db.log("error", `Connect ${id} failed: ${e.message}`); return back("error=" + encodeURIComponent(String(e.message).slice(0, 200))); }
}
