import { cookies } from "next/headers";
import { sign, verify, safeEqual } from "./crypto";

const COOKIE = "mm_session";
export async function login(password: string): Promise<boolean> {
  const expected = process.env.OWNER_PASSWORD;
  if (!expected || !safeEqual(password, expected)) return false;
  const exp = Date.now() + 14 * 864e5;
  (await cookies()).set(COOKIE, sign(`owner:${exp}`), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 14 * 86400 });
  return true;
}
export async function logout() { (await cookies()).delete(COOKIE); }
export async function isOwner(): Promise<boolean> {
  const p = verify((await cookies()).get(COOKIE)?.value);
  return !!p && p.startsWith("owner:") && Number(p.split(":")[1]) > Date.now();
}
/** For cron / ingest endpoints: shared secret in Authorization: Bearer. */
export function bearerOk(req: Request, envName: "CRON_SECRET" | "INGEST_SECRET"): boolean {
  const s = process.env[envName]; if (!s) return false;
  return safeEqual(req.headers.get("authorization") ?? "", `Bearer ${s}`);
}
