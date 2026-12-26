/**
 * Reel renderer. Run on GitHub Actions (free) or any machine with ffmpeg:  npm run render
 * For each queued clip: pick an unused scene, cover-scale+crop to 1080x1920 (no borders), burn captions, store, record fingerprint.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as db from "../src/lib/db";
import { nextSegment, reframeFilter, segmentFingerprint, type Segment } from "../src/lib/clips";

const CACHE = process.env.RENDER_CACHE || path.join(process.cwd(), ".data", "cache");
const OUT = process.env.RENDER_OUT || path.join(process.cwd(), "public", "clips");

const run = (cmd: string, args: string[]) => { const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20 }); if (r.status !== 0) throw new Error(`${cmd} failed: ${(r.stderr || "").slice(-600)}`); return r.stdout; };
export const probe = (f: string) => { const j = JSON.parse(run("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", f]));
  const v = j.streams.find((s: any) => s.codec_type === "video"); return { w: v.width as number, h: v.height as number, dur: Number(j.format.duration), hasAudio: j.streams.some((s: any) => s.codec_type === "audio") }; };

/** Download once: cached by URL hash so the same file is never fetched twice. */
async function localSource(src: string): Promise<string> {
  if (!/^https?:/.test(src)) return src;
  fs.mkdirSync(CACHE, { recursive: true });
  const f = path.join(CACHE, createHash("sha1").update(src).digest("hex") + ".mp4");
  if (!fs.existsSync(f)) { const r = await fetch(src); if (!r.ok) throw new Error(`Download ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  return f;
}
const srcHash = (f: string) => { const fd = fs.openSync(f, "r"); const b = Buffer.alloc(1 << 20); const n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); return createHash("sha256").update(b.subarray(0, n)).update(String(fs.statSync(f).size)).digest("hex"); };

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "’").replace(/%/g, "\\%");

export function hooks(title: string): string[] { return [`Watch: ${title}`, "Mariza has a new adventure!", "Can you spot the surprise?", "Sing along with Mariza!", "Little ones love this moment"]; }

export async function renderClip(clip: db.Row, cartoon: db.Row) {
  const file = await localSource(cartoon.source_path || cartoon.source_url); const info = probe(file); const hash = srcHash(file);
  const used: Segment[] = (await db.list("clips", (c) => c.cartoon_id === cartoon.id && c.segment && c.status !== "failed")).map((c) => c.segment);
  const seg = nextSegment(info.dur, used, 20);
  if (!seg) { await db.update("clips", clip.id, { status: "exhausted", note: "Every scene of this cartoon has already been used" }); return null; }
  const fp = segmentFingerprint(hash, seg);
  if ((await db.list("clips", (c) => c.fingerprint === fp && c.id !== clip.id)).length) { await db.update("clips", clip.id, { status: "exhausted", note: "duplicate" }); return null; }
  fs.mkdirSync(OUT, { recursive: true }); const out = path.join(OUT, `${clip.id}.mp4`);
  const hook = hooks(cartoon.title)[used.length % 5];
  const vf = [reframeFilter(info.w, info.h, cartoon.focus_x ?? 0.5),
    `drawtext=text='${esc(hook)}':fontcolor=white:fontsize=64:box=1:boxcolor=0x6d4aff@0.85:boxborderw=24:x=(w-text_w)/2:y=h*0.12:enable='between(t,0,5)'`,
    `fade=t=in:st=0:d=0.3`].join(",");
  const args = ["-y", "-ss", String(seg.start), "-t", String(seg.end - seg.start), "-i", file, "-vf", vf, "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"];
  args.push(...(info.hasAudio ? ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.2", "-c:a", "aac", "-b:a", "160k"] : ["-an"]), "-movflags", "+faststart", out);
  run("ffmpeg", args);
  const o = probe(out); if (o.w !== 1080 || o.h !== 1920) throw new Error(`Output is ${o.w}x${o.h}, expected 1080x1920`);
  const cover = out.replace(/\.mp4$/, ".jpg"); run("ffmpeg", ["-y", "-ss", "1", "-i", out, "-frames:v", "1", "-q:v", "3", cover]);
  const base = process.env.SUPABASE_URL ? await upload(out, cover, clip.id) : { video: `/clips/${clip.id}.mp4`, cover: `/clips/${clip.id}.jpg` };
  return db.update("clips", clip.id, { status: "ready", segment: seg, fingerprint: fp, source_hash: hash, public_url: base.video, cover_url: base.cover, title: cartoon.title, hook, duration: seg.end - seg.start, width: o.w, height: o.h });
}

async function upload(video: string, cover: string, id: string) {
  const url = process.env.SUPABASE_URL!, key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  for (const [f, ct, name] of [[video, "video/mp4", `${id}.mp4`], [cover, "image/jpeg", `${id}.jpg`]] as const) {
    const r = await fetch(`${url}/storage/v1/object/clips/${name}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": ct, "x-upsert": "true" }, body: new Uint8Array(fs.readFileSync(f)) });
    if (!r.ok) throw new Error(`Storage upload ${r.status}: ${await r.text()}`);
  }
  return { video: `${url}/storage/v1/object/public/clips/${id}.mp4`, cover: `${url}/storage/v1/object/public/clips/${id}.jpg` };
}

async function main() {
  const queued = await db.list("clips", (c) => c.status === "queued"); let n = 0;
  for (const clip of queued) {
    const cartoon = await db.get("cartoons", clip.cartoon_id);
    if (!cartoon || !(cartoon.source_path || cartoon.source_url)) { await db.update("clips", clip.id, { status: "failed", note: "Cartoon has no video source" }); continue; }
    try { if (await renderClip(clip, cartoon)) n++; } catch (e: any) { await db.update("clips", clip.id, { status: "failed", note: String(e.message).slice(0, 300) }); await db.log("error", `Render failed: ${e.message}`); }
  }
  console.log(`rendered ${n} of ${queued.length} queued clips`);
}
if (process.argv[1]?.endsWith("render.ts")) main();
