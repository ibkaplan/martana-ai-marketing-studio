import { owner } from "@/lib/guard";
import * as db from "@/lib/db";
export const DELETE = (_: Request, { params }: { params: Promise<{ id: string }> }) => owner(async () => {
  const { id } = await params;
  // Tokens are deleted locally; also revoke the app in the platform's settings for full removal.
  await db.update("connections", id, { status: "disconnected", token_enc: null }); await db.log("info", "Account disconnected", { id });
});
