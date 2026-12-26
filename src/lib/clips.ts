/** Segment planner: picks a not-yet-used segment, keeping scenes varied and never repeating one. */
import { sha256 } from "./crypto";

export type Segment = { start: number; end: number };
export const CLIP_MIN = 12, CLIP_MAX = 30;

/** Fingerprint for a source+segment (rounded to 1s) – the permanent no-duplicate key. */
export const segmentFingerprint = (sourceHash: string, s: Segment) => sha256(`${sourceHash}:${Math.round(s.start)}-${Math.round(s.end)}`);

export function overlaps(a: Segment, b: Segment) { return a.start < b.end && b.start < a.end; }

/**
 * Choose the next segment: windows of `len` seconds stepped across the video; skip any overlapping a used one.
 * Prefers the window farthest from previously used ones so consecutive Reels show different scenes.
 */
export function nextSegment(duration: number, used: Segment[], len = 20): Segment | null {
  const l = Math.min(Math.max(len, CLIP_MIN), CLIP_MAX, duration);
  if (duration < CLIP_MIN) return null;
  const cands: Segment[] = [];
  for (let s = 0; s + l <= duration + 0.01; s += 5) cands.push({ start: s, end: Math.min(s + l, duration) });
  const free = cands.filter((c) => !used.some((u) => overlaps(c, u)));
  if (!free.length) return null;
  const mid = (s: Segment) => (s.start + s.end) / 2;
  const dist = (c: Segment) => used.length ? Math.min(...used.map((u) => Math.abs(mid(u) - mid(c)))) : 0;
  return free.sort((a, b) => dist(b) - dist(a) || a.start - b.start)[0];
}

/** ffmpeg filter: cover-scale to 1080x1920 (no borders), crop around focusX (0..1, face-centre hint). */
export function reframeFilter(srcW: number, srcH: number, focusX = 0.5): string {
  const scale = Math.max(1080 / srcW, 1920 / srcH);
  const w = Math.ceil(srcW * scale / 2) * 2, h = Math.ceil(srcH * scale / 2) * 2;
  const x = Math.round(Math.min(Math.max(focusX * w - 540, 0), w - 1080));
  const y = Math.round((h - 1920) / 2);
  return `scale=${w}:${h},crop=1080:1920:${x}:${y},setsar=1`;
}
