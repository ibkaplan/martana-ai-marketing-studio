import { owner } from "@/lib/guard";
import * as db from "@/lib/db";
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) => owner(async () => {
  const { id } = await params; const { status } = await req.json();
  if (!["active", "paused", "archived"].includes(status)) return Response.json({ error: "Bad status" }, { status: 400 });
  await db.update("campaigns", id, { status }); await db.log("info", `Campaign ${status}`, { id });
});
