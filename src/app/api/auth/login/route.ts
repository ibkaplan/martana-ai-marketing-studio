import { login } from "@/lib/auth";
export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  return (await login(String(password))) ? Response.json({ ok: true }) : Response.json({ error: "Wrong password" }, { status: 401 });
}
