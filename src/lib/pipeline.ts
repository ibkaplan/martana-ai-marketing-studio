/** Posting policy + workflow: dedupe, daily caps, approval mode, retries. */
import * as db from "./db";
import { publish, PLATFORMS, type PlatformId } from "./platforms";

export const MAX_ATTEMPTS = 3;
export const DAILY_CAP: Record<PlatformId, number> = { facebook: 2, instagram: 2, tiktok: 3, youtube: 2, pinterest: 5 };
export const retryDelayMin = (attempt: number) => 15 * 4 ** (attempt - 1); // 15m, 60m, 240m

export const KIDS_HASHTAGS = ["#kidscartoon", "#toddlers", "#preschool", "#cartoonsforkids", "#MarizaAndFriends"];

export function platformCaption(p: PlatformId, c: { title: string; hook: string; link?: string }) {
  const base = `${c.hook}`;
  switch (p) {
    case "tiktok": return { title: c.title, caption: base.slice(0, 150), hashtags: KIDS_HASHTAGS.slice(0, 4) };
    case "youtube": return { title: c.title, caption: `${base}\n\nNew episodes of Mariza and Friends for ages 2–6.`, hashtags: ["#kids", "#cartoon", "#Shorts"] };
    case "pinterest": return { title: c.title, caption: `${base} Watch Mariza and Friends.`, hashtags: ["#kidsentertainment", "#toddleractivities"], link: c.link };
    case "facebook": return { title: c.title, caption: `${base}`, hashtags: KIDS_HASHTAGS.slice(0, 3), link: c.link };
    default: return { title: c.title, caption: base, hashtags: KIDS_HASHTAGS };
  }
}

/** Duplicate guard: a (clip, platform) pair may be posted once, ever. */
export async function alreadyPosted(fingerprint: string, platform: PlatformId) {
  return (await db.list("fingerprints", (f) => f.fingerprint === fingerprint && f.platform === platform)).length > 0;
}

export async function publishedToday(platform: PlatformId, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  return (await db.list("posts", (p) => p.platform === platform && p.status === "published" && String(p.published_at).startsWith(day))).length;
}

/** Called by cron. Never publishes while paused. Returns a summary. */
export async function tick(now = new Date()) {
  const s = await db.getSettings();
  const out = { paused: s.paused, published: 0, failed: 0, awaiting: 0, skipped: 0 };
  if (s.paused) return out;
  const due = await db.list("posts", (p) => ["scheduled", "retry"].includes(p.status) && new Date(p.scheduled_for ?? 0) <= now);
  for (const post of due) {
    const campaign = post.campaign_id ? await db.get("campaigns", post.campaign_id) : null;
    if (campaign && campaign.status !== "active") { out.skipped++; continue; }
    const needsOk = s.mode === "approval" || !s.autoCategories.includes(post.category ?? "promo");
    if (needsOk && !post.approved) { await db.update("posts", post.id, { status: "needs_approval" }); out.awaiting++; continue; }
    if (await alreadyPosted(post.fingerprint, post.platform)) { await db.update("posts", post.id, { status: "skipped_duplicate" }); out.skipped++; continue; }
    if ((await publishedToday(post.platform, now)) >= DAILY_CAP[post.platform as PlatformId]) { out.skipped++; continue; }
    const conn = await db.get("connections", post.connection_id);
    if (!conn || conn.status !== "connected") { await db.update("posts", post.id, { status: "failed", error: "Account not connected" }); out.failed++; continue; }
    const clip = await db.get("clips", post.clip_id);
    if (!clip?.public_url) { await db.update("posts", post.id, { status: "failed", error: "Clip has no public URL yet" }); out.failed++; continue; }
    const attempt = (post.attempts ?? 0) + 1;
    try {
      const r = await publish(conn, { videoUrl: clip.public_url, videoBytes: async () => Buffer.from(await (await fetch(clip.public_url)).arrayBuffer()),
        title: post.title, caption: post.caption, hashtags: post.hashtags ?? [], link: post.link, coverUrl: clip.cover_url, madeForKids: true });
      await db.update("posts", post.id, { status: "published", published_at: now.toISOString(), external_id: r.externalId, url: r.url, visibility: r.visibility, note: r.note, attempts: attempt, error: null });
      await db.insert("fingerprints", { fingerprint: post.fingerprint, platform: post.platform, post_id: post.id });
      await db.log("info", `Published to ${PLATFORMS[post.platform as PlatformId].name}`, { post: post.id, visibility: r.visibility });
      out.published++;
    } catch (e: any) {
      const give = attempt >= MAX_ATTEMPTS;
      await db.update("posts", post.id, { status: give ? "failed" : "retry", attempts: attempt, error: String(e.message).slice(0, 400),
        scheduled_for: give ? post.scheduled_for : new Date(now.getTime() + retryDelayMin(attempt) * 60_000).toISOString() });
      await db.log("error", `Publish failed (${attempt}/${MAX_ATTEMPTS}) on ${post.platform}: ${e.message}`, { post: post.id });
      out.failed++;
    }
  }
  return out;
}
