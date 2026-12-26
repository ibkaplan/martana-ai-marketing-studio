import * as db from "@/lib/db"; import Act from "@/components/Act"; import { PLATFORMS, PLATFORM_IDS, credsConfigured } from "@/lib/platforms"; import { usingSupabase } from "@/lib/db";
export default async function Page() {
  const s = await db.getSettings();
  return <><div className="top"><div><h1>Settings</h1></div></div><div className="grid g2">
    <div className="card"><h2>Publishing mode</h2><p className="small mut">Approval Mode prepares posts and waits for your OK. Automatic Mode publishes only the categories you allow.</p>
      <div className="row"><Act url="/api/settings" body={{ mode: "approval" }} label="Approval Mode" cls={s.mode === "approval" ? "" : "sec"} /><Act url="/api/settings" body={{ mode: "automatic", autoCategories: ["promo"] }} label="Automatic Mode (promo posts)" cls={s.mode === "automatic" ? "" : "sec"} confirmText="Allow promotional posts to publish without asking you first?" /></div></div>
    <div className="card"><h2>Language</h2><div className="row"><Act url="/api/settings" body={{ language: "en" }} label="English" cls={s.language === "en" ? "" : "sec"} /><Act url="/api/settings" body={{ language: "ru" }} label="Русский" cls={s.language === "ru" ? "" : "sec"} /></div></div>
    <div className="card"><h2>System status</h2><p className="small">Storage: <b>{usingSupabase() ? "Supabase (cloud)" : "local files"}</b></p>{PLATFORM_IDS.map((p) => <div className="small" key={p}>{PLATFORMS[p].name}: {credsConfigured(p) ? "app credentials set" : "needs app credentials"}</div>)}</div>
    <div className="card"><h2>Session</h2><Act url="/api/auth/logout" label="Sign out" confirmText="Sign out?" /></div></div></>;
}
