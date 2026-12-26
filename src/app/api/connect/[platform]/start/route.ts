import { cookies } from "next/headers";
import { isOwner } from "@/lib/auth";
import { authUrl, credsConfigured, PLATFORM_IDS, PLATFORMS, type PlatformId } from "@/lib/platforms";
import { newId } from "@/lib/crypto";
export async function GET(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  if (!(await isOwner())) return new Response("Not signed in", { status: 401 });
  const { platform } = await params; const id = platform as PlatformId;
  if (!PLATFORM_IDS.includes(id)) return new Response("Unknown platform", { status: 404 });
  if (!credsConfigured(id)) return Response.redirect(new URL(`/accounts?error=${encodeURIComponent(`${PLATFORMS[id].name}: app credentials (${PLATFORMS[id].envKeys.join(", ")}) are not configured yet`)}`, req.url));
  const state = `${id}.${newId("st")}`;
  (await cookies()).set("mm_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return Response.redirect(authUrl(id, state));
}
