/**
 * Tiny collection store. Production: Supabase (Postgres, see supabase/migrations).
 * Local dev without Supabase: JSON files in .data/ (clearly flagged in the UI).
 * Tables used: see TABLES.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { newId } from "./crypto";

export const TABLES = [
  "businesses", "connections", "cartoons", "clips", "campaigns", "posts",
  "audiences", "analytics", "activity", "commands", "settings", "fingerprints", "budget_ledger",
] as const;
export type Table = (typeof TABLES)[number];
export type Row = Record<string, any> & { id: string };

let sb: SupabaseClient | null = null;
export const usingSupabase = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
function client() {
  if (!sb) sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  return sb;
}

const DIR = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data");
async function readFile(t: Table): Promise<Row[]> {
  try { return JSON.parse(await fs.readFile(path.join(DIR, `${t}.json`), "utf8")); } catch { return []; }
}
async function writeFile(t: Table, rows: Row[]) {
  await fs.mkdir(DIR, { recursive: true });
  const f = path.join(DIR, `${t}.json`), tmp = f + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(rows, null, 2));
  await fs.rename(tmp, f);
}

export async function list(t: Table, filter?: (r: Row) => boolean, opts?: { sort?: string; desc?: boolean; limit?: number }): Promise<Row[]> {
  let rows: Row[];
  if (usingSupabase()) {
    const { data, error } = await client().from(t).select("*").limit(5000);
    if (error) throw new Error(`${t}: ${error.message}`);
    rows = (data ?? []).map(fromDb);
  } else rows = await readFile(t);
  if (filter) rows = rows.filter(filter);
  if (opts?.sort) {
    const k = opts.sort; rows.sort((a, b) => String(a[k] ?? "").localeCompare(String(b[k] ?? "")) * (opts.desc ? -1 : 1));
  }
  return opts?.limit ? rows.slice(0, opts.limit) : rows;
}
export async function get(t: Table, id: string) { return (await list(t, (r) => r.id === id))[0] ?? null; }

export async function insert(t: Table, row: Partial<Row>): Promise<Row> {
  const r = { id: newId(t.slice(0, 3)), created_at: new Date().toISOString(), ...row } as Row;
  if (usingSupabase()) {
    const { error } = await client().from(t).insert(toDb(r));
    if (error) throw new Error(`${t}: ${error.message}`);
  } else { const rows = await readFile(t); rows.push(r); await writeFile(t, rows); }
  return r;
}
export async function update(t: Table, id: string, patch: Partial<Row>): Promise<Row | null> {
  const p = { ...patch, updated_at: new Date().toISOString() };
  if (usingSupabase()) {
    const { data, error } = await client().from(t).update(toDb(p as Row)).eq("id", id).select().maybeSingle();
    if (error) throw new Error(`${t}: ${error.message}`);
    return data ? fromDb(data) : null;
  }
  const rows = await readFile(t); const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null; rows[i] = { ...rows[i], ...p }; await writeFile(t, rows); return rows[i];
}
export async function remove(t: Table, id: string) {
  if (usingSupabase()) { await client().from(t).delete().eq("id", id); return; }
  await writeFile(t, (await readFile(t)).filter((r) => r.id !== id));
}

// Supabase tables keep the full object in a `data` jsonb column plus indexed id/created_at, so schemas stay flexible.
function toDb(r: Row) { const { id, created_at, updated_at, ...rest } = r as any; return { id, ...(created_at ? { created_at } : {}), updated_at, data: rest }; }
function fromDb(d: any): Row { return { ...(d.data ?? {}), id: d.id, created_at: d.created_at, updated_at: d.updated_at }; }

export async function log(kind: "info" | "warn" | "error", message: string, meta: Record<string, unknown> = {}) {
  try { await insert("activity", { kind, message, meta }); } catch { /* never throw from logging */ }
}

// Settings (single row id "global")
export type Settings = { paused: boolean; mode: "approval" | "automatic"; autoCategories: string[]; budgetUsd: number; timezone: string; language: "en" | "ru" };
export const DEFAULT_SETTINGS: Settings = { paused: false, mode: "approval", autoCategories: [], budgetUsd: 0, timezone: "America/New_York", language: "en" };
export async function getSettings(): Promise<Settings> {
  const r = await get("settings", "global"); return { ...DEFAULT_SETTINGS, ...(r ?? {}) } as Settings;
}
export async function saveSettings(p: Partial<Settings>) {
  const cur = await get("settings", "global");
  if (cur) return update("settings", "global", p);
  return insert("settings", { id: "global", ...DEFAULT_SETTINGS, ...p });
}
