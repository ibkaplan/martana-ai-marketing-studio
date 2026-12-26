import { owner } from "@/lib/guard";
import * as db from "@/lib/db";
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) => owner(async () => {
  const { id } = await params; const { action, scheduled_for } = await req.json();
  if (action === "approve") await db.update("posts", id, { approved: true, status: "scheduled", scheduled_for: scheduled_for ?? new Date().toISOString() });
  else if (action === "reject") await db.update("posts", id, { status: "rejected" });
  else if (action === "reschedule" && scheduled_for) await db.update("posts", id, { scheduled_for, status: "scheduled" });
  else return Response.json({ error: "Bad action" }, { status: 400 });
  await db.log("info", `Post ${action}`, { id });
});
