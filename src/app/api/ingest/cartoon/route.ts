import { bearerOk } from "@/lib/auth";
import { addCartoon } from "@/lib/library";
/** Martana AI Studio (or tools/sync-studio.mjs) posts a cartoon here when it is marked ready for promotion. */
export async function POST(req: Request) {
  if (!bearerOk(req, "INGEST_SECRET")) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try { return Response.json(await addCartoon({ ...(await req.json()), ready_for_promotion: true })); }
  catch (e: any) { return Response.json({ error: e.message }, { status: 400 }); }
}
