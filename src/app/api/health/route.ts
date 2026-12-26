import { usingSupabase } from "@/lib/db";
import { PLATFORM_IDS, credsConfigured } from "@/lib/platforms";
export async function GET() { return Response.json({ ok: true, storage: usingSupabase() ? "supabase" : "local-files", platforms: Object.fromEntries(PLATFORM_IDS.map((p) => [p, credsConfigured(p) ? "credentials set" : "needs app credentials"])) }); }
