import * as db from "./db";
import { platformCaption, DAILY_CAP } from "./pipeline";
import type { PlatformId } from "./platforms";

/** Parent-friendly default posting hours (local to settings.timezone is approximated in UTC offset hours). */
export const BEST_HOURS = [9, 12, 17, 19];

export function nextSlot(after: Date, taken: Date[]): Date {
  for (let d = 0; d < 30; d++) for (const h of BEST_HOURS) {
    const t = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate() + d, h, 0));
    if (t > after && !taken.some((x) => Math.abs(+x - +t) < 3 * 3600_000)) return t;
  }
  return new Date(+after + 86400_000);
}

/** For every active campaign + ready clip + connected account: schedule one post per (clip, platform), ever. */
export async function planPosts(now = new Date()) {
  const s = await db.getSettings(); if (s.paused) return 0;
  const campaigns = await db.list("campaigns", (c) => c.status === "active");
  const conns = await db.list("connections", (c) => c.status === "connected");
  const clips = await db.list("clips", (c) => c.status === "ready" && !!c.public_url);
  const posts = await db.list("posts");
  let made = 0;
  for (const camp of campaigns) for (const clip of clips) {
    if (clip.business_id && clip.business_id !== camp.business_id) continue;
    for (const conn of conns) {
      const platform = conn.platform as PlatformId;
      if (posts.some((p) => p.clip_id === clip.id && p.platform === platform)) continue; // never duplicate
      const futureOnPlatform = posts.filter((p) => p.platform === platform && ["scheduled", "needs_approval", "retry"].includes(p.status));
      if (futureOnPlatform.length >= DAILY_CAP[platform] * 3) continue; // don't flood the queue
      const when = nextSlot(now, futureOnPlatform.map((p) => new Date(p.scheduled_for)));
      const cap = platformCaption(platform, { title: clip.title, hook: clip.hook ?? clip.title, link: camp.link });
      const row = await db.insert("posts", { campaign_id: camp.id, clip_id: clip.id, connection_id: conn.id, platform, status: "scheduled",
        scheduled_for: when.toISOString(), fingerprint: clip.fingerprint, category: "promo", approved: false, attempts: 0, ...cap });
      posts.push(row); made++;
    }
  }
  return made;
}
