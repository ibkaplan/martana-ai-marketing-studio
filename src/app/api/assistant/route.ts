import { owner } from "@/lib/guard";
import { runCommand } from "@/lib/assistant";
export const POST = (req: Request) => owner(async () => {
  const { text } = await req.json(); if (!text || String(text).length > 1000) return Response.json({ error: "Empty or too long" }, { status: 400 });
  return runCommand(String(text));
});
