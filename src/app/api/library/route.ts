import { owner } from "@/lib/guard";
import * as db from "@/lib/db";
import { addCartoon } from "@/lib/library";
export const POST = (req: Request) => owner(async () => addCartoon(await req.json()));
export const PATCH = (req: Request) => owner(async () => { const { id, ready_for_promotion } = await req.json(); return db.update("cartoons", id, { ready_for_promotion: !!ready_for_promotion }); });
