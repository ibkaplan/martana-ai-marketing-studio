import { redirect } from "next/navigation";
import { isOwner } from "@/lib/auth";
import { getSettings, usingSupabase } from "@/lib/db";
import Nav from "@/components/Nav";
import PauseButton from "@/components/PauseButton";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await isOwner())) redirect("/login");
  const s = await getSettings();
  return <div className="shell"><aside className="side"><div className="brand">Martana AI<small>Marketing Studio · $0 ad budget</small></div><Nav /></aside>
    <main className="main">
      {!usingSupabase() && <div className="banner warn">Local storage mode: Supabase is not configured, so data is saved only on this machine. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for cloud operation.</div>}
      {s.paused && <div className="banner err">Marketing is PAUSED. Nothing is being published.</div>}
      {children}<PauseButton paused={s.paused} /></main></div>;
}
