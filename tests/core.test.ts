import { test } from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process";
process.env.TOKEN_ENC_KEY = Buffer.alloc(32, 7).toString("base64"); process.env.SESSION_SECRET = "test-secret-test-secret";
process.env.LOCAL_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mm-"));
delete process.env.SUPABASE_URL;
const { encryptSecret, decryptSecret, sign, verify } = await import("../src/lib/crypto");
const { parseCommand, runCommand } = await import("../src/lib/assistant");
const { nextSegment, reframeFilter, overlaps } = await import("../src/lib/clips");
const db = await import("../src/lib/db");
const { tick } = await import("../src/lib/pipeline");
const { planPosts } = await import("../src/lib/planner");
const { addCartoon } = await import("../src/lib/library");

test("token encryption round-trips and tamper fails", () => {
  const c = encryptSecret("secret-token"); assert.equal(decryptSecret(c), "secret-token"); assert.ok(!c.includes("secret-token"));
  assert.throws(() => decryptSecret(c.slice(0, -2) + "xx"));
});
test("session signing rejects forgery", () => { const t = sign("owner:1"); assert.equal(verify(t), "owner:1"); assert.equal(verify(t.replace(/.$/, "A")), null); assert.equal(verify(undefined), null); });
test("assistant understands English and Russian", () => {
  assert.equal(parseCommand("Promote my new cartoon").intent, "promote_cartoon");
  assert.equal(parseCommand("Promote all Mariza and Friends episodes continuously").intent, "promote_all_episodes");
  assert.equal(parseCommand("Create new promotional Reels").intent, "create_reels");
  assert.equal(parseCommand("Find relevant audiences of parents with children ages 2-6").intent, "find_audience");
  assert.equal(parseCommand("Promote LifeJoy").business, "LifeJoy");
  assert.equal(parseCommand("Show me my marketing results").intent, "show_results");
  assert.equal(parseCommand("Продвигай мой новый мультфильм").intent, "promote_cartoon");
  assert.equal(parseCommand("Покажи результаты").intent, "show_results");
  assert.equal(parseCommand("Найди родителей детей 2–6 лет").intent, "find_audience");
  assert.equal(parseCommand("Создай новые рилсы").intent, "create_reels");
  assert.equal(parseCommand("Buy ads and boost my posts").intent, "spend_money");
  assert.equal(parseCommand("Promote LifeJoy").lang, "en"); assert.equal(parseCommand("Продвигай LifeJoy").lang, "ru");
});
test("segments never overlap and exhaust", () => {
  const used: any[] = []; for (let i = 0; i < 20; i++) { const s = nextSegment(120, used, 20); if (!s) break; assert.ok(!used.some((u) => overlaps(u, s))); used.push(s); }
  assert.ok(used.length >= 5 && used.length <= 6); assert.equal(nextSegment(120, used, 20), null); assert.equal(nextSegment(5, []), null);
});
test("reframe fills 1080x1920 for any source", () => {
  for (const [w, h] of [[1920, 1080], [1280, 720], [1080, 1920], [640, 360], [1000, 1000]]) {
    const m = reframeFilter(w, h, 0.3).match(/scale=(\d+):(\d+),crop=1080:1920:(\d+):(\d+)/)!; const [sw, sh, x, y] = m.slice(1).map(Number);
    assert.ok(sw >= 1080 && sh >= 1920 && x + 1080 <= sw && y + 1920 <= sh, `${w}x${h}`);
  }
});
test("ad spend command never changes budget", async () => { const r = await runCommand("boost my posts with paid ads"); assert.equal(r.parsed.intent, "spend_money"); assert.equal((await db.getSettings()).budgetUsd, 0); });
test("campaigns have no end date; command is idempotent", async () => {
  await runCommand("Promote all Mariza and Friends episodes continuously"); await runCommand("Promote all Mariza and Friends episodes continuously");
  const c = await db.list("campaigns"); assert.equal(c.length, 1); assert.equal(c[0].ends_at, null); assert.equal(c[0].budget_usd, 0);
});
test("library is idempotent", async () => { const a = await addCartoon({ title: "Ep 1", external_ref: "x1" }); const b = await addCartoon({ title: "Ep 1 again", external_ref: "x1" }); assert.equal(b.id, a.id); });

test("pause blocks publishing; approval mode holds posts; dupes never post", async () => {
  const conn = await db.insert("connections", { platform: "pinterest", account_id: "a", account_name: "t", status: "connected", token_enc: encryptSecret(JSON.stringify({ access_token: "x" })) });
  const clip = await db.insert("clips", { status: "ready", public_url: "https://example.invalid/v.mp4", fingerprint: "fp1", title: "T", hook: "H" });
  assert.ok((await planPosts()) >= 1); assert.equal((await planPosts()), 0, "no second post for same clip+platform");
  const post = (await db.list("posts"))[0]; await db.update("posts", post.id, { scheduled_for: new Date(Date.now() - 1000).toISOString() });
  await db.saveSettings({ paused: true }); let r = await tick(); assert.equal(r.paused, true); assert.equal((await db.get("posts", post.id))!.status, "scheduled");
  await db.saveSettings({ paused: false, mode: "approval" }); r = await tick(); assert.equal(r.awaiting, 1); assert.equal((await db.get("posts", post.id))!.status, "needs_approval");
  await db.insert("fingerprints", { fingerprint: "fp1", platform: "pinterest" });
  await db.update("posts", post.id, { approved: true, status: "scheduled" }); r = await tick(); assert.equal((await db.get("posts", post.id))!.status, "skipped_duplicate");
  void conn; void clip;
});
test("failed publish retries then gives up after 3 attempts", async () => {
  await db.saveSettings({ paused: false, mode: "approval" });
  const conn = await db.insert("connections", { platform: "tiktok", account_id: "b", account_name: "t2", status: "connected", token_enc: encryptSecret(JSON.stringify({ access_token: "x" })) });
  const clip = await db.insert("clips", { status: "ready", public_url: "http://127.0.0.1:9/v.mp4", fingerprint: "fp2", title: "T2" });
  const p = await db.insert("posts", { platform: "tiktok", connection_id: conn.id, clip_id: clip.id, fingerprint: "fp2", status: "scheduled", approved: true, scheduled_for: new Date(0).toISOString(), title: "T2", caption: "c", hashtags: [] });
  for (let i = 1; i <= 3; i++) { await tick(); const x = (await db.get("posts", p.id))!; assert.equal(x.attempts, i); assert.equal(x.status, i < 3 ? "retry" : "failed"); await db.update("posts", p.id, { scheduled_for: new Date(0).toISOString() }); }
  await tick(); assert.equal((await db.get("posts", p.id))!.attempts, 3);
});
test("renderer outputs a real 1080x1920 clip and never repeats a scene", { timeout: 120000 }, async () => {
  const src = path.join(os.tmpdir(), "src-test.mp4");
  spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30:duration=70", "-f", "lavfi", "-i", "sine=frequency=440:duration=70", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
  process.env.RENDER_OUT = path.join(os.tmpdir(), "mm-out"); process.env.RENDER_CACHE = path.join(os.tmpdir(), "mm-cache");
  const { renderClip, probe } = await import("../worker/render");
  const cartoon = await db.insert("cartoons", { title: "Test Cartoon", source_path: src, ready_for_promotion: true });
  const segs: any[] = [];
  for (let i = 0; i < 3; i++) { const clip = await db.insert("clips", { cartoon_id: cartoon.id, status: "queued" }); const r = (await renderClip(clip, cartoon))!; segs.push(r.segment);
    const m = probe(path.join(process.env.RENDER_OUT!, `${clip.id}.mp4`)); assert.deepEqual([m.w, m.h, m.hasAudio], [1080, 1920, true]); assert.ok(r.fingerprint); }
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(!overlaps(segs[i], segs[j]));
});
