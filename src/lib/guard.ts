import { isOwner } from "./auth";
export async function owner<T>(fn: () => Promise<T>): Promise<Response> {
  if (!(await isOwner())) return Response.json({ error: "Not signed in" }, { status: 401 });
  try { const r = await fn(); return r instanceof Response ? r : Response.json(r ?? { ok: true }); }
  catch (e: any) { return Response.json({ error: String(e.message ?? e) }, { status: 500 }); }
}
