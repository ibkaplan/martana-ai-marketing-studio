import * as db from "@/lib/db";
export default async function Page() {
  const s = await db.getSettings();
  const costs = [["Advertising / boosted posts", "$0.00", "Never purchased without your explicit approval"], ["Vercel hosting (Hobby)", "$0.00", "Free tier; daily cron only. Pro ($20/mo) needed for sub-daily cron on Vercel"], ["Supabase (Free)", "$0.00", "Free tier pauses after inactivity; Pro is $25/mo"], ["Reel rendering (GitHub Actions)", "$0.00", "Free minutes included with your account; check private-repo limits"], ["Claude API (optional)", "off", "Assistant is rule-based and free. Enabling an LLM would be usage-billed and shown here first"]];
  return <><div className="top"><div><h1>Marketing Budget</h1><p className="sub">Default advertising budget: <b>${s.budgetUsd.toFixed(2)}</b></p></div></div>
    <div className="grid g2"><div className="card stat s3"><div className="n">${s.budgetUsd.toFixed(2)}</div><div className="l">Ad spend allowed</div></div>
      <div className="card"><h2>Policy</h2><p className="small">No ads, boosts or paid services are ever enabled automatically. Any cost is listed here before you opt in.</p></div></div>
    <div className="card" style={{ marginTop: 16 }}><h2>Cost transparency</h2><table><tbody>{costs.map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td><td className="small mut">{c}</td></tr>)}</tbody></table></div></>;
}
