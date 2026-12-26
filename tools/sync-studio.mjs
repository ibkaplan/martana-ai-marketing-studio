#!/usr/bin/env node
// Read-only bridge from your local Martana AI Studio to the marketing cloud app. Never modifies the studio.
// Usage: MARKETING_URL=https://your-app.vercel.app INGEST_SECRET=... STUDIO_DATA=~/projects/martana-ai-studio/data npm run sync-studio
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const url = process.env.MARKETING_URL, secret = process.env.INGEST_SECRET;
const dir = (process.env.STUDIO_DATA || path.join(os.homedir(), "projects/martana-ai-studio/data")).replace(/^~/, os.homedir());
if (!url || !secret) { console.error("Set MARKETING_URL and INGEST_SECRET"); process.exit(1); }
const projects = path.join(dir, "projects");
if (!fs.existsSync(projects)) { console.error(`No studio projects at ${projects}`); process.exit(1); }
let sent = 0;
for (const f of fs.readdirSync(projects).filter((x) => x.endsWith(".json"))) {
  const p = JSON.parse(fs.readFileSync(path.join(projects, f), "utf8"));
  if (!p.readyForPromotion) continue;                 // only cartoons you flagged
  const body = { title: p.title || p.name || p.id, description: p.synopsis || "", external_ref: `studio:${p.id}`, source_url: p.publicVideoUrl, characters: p.characters?.map((c) => c.name ?? c) ?? [] };
  const r = await fetch(`${url}/api/ingest/cartoon`, { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  console.log(r.status, body.title, r.ok ? ((await r.json()).duplicate ? "(already known)" : "(added)") : await r.text()); sent++;
}
console.log(`${sent} flagged cartoon(s) processed`);
