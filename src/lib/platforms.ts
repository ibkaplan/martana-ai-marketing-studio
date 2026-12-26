/**
 * Official-API adapters. Nothing here simulates success: every call hits the real platform API and
 * throws on failure. Without app credentials the platform shows "needs app credentials".
 */
import { decryptSecret, encryptSecret } from "./crypto";
import * as db from "./db";

export type PlatformId = "facebook" | "instagram" | "tiktok" | "youtube" | "pinterest";
export const PLATFORM_IDS: PlatformId[] = ["facebook", "instagram", "tiktok", "youtube", "pinterest"];

export type PlatformInfo = {
  id: PlatformId; name: string; oauthGroup: "meta" | "tiktok" | "google" | "pinterest";
  envKeys: string[]; scopes: string[]; formats: string[]; approvalNote: string; docs: string;
};

const GRAPH = process.env.META_GRAPH_VERSION || "v23.0";

export const PLATFORMS: Record<PlatformId, PlatformInfo> = {
  facebook: {
    id: "facebook", name: "Facebook Pages", oauthGroup: "meta", envKeys: ["META_APP_ID", "META_APP_SECRET"],
    scopes: ["pages_show_list", "pages_manage_posts", "pages_read_engagement", "read_insights"],
    formats: ["page video / Reel", "page post with link"],
    approvalNote: "Posting to Pages you manage works in Development mode for app admins/testers. Serving other people's Pages requires Meta App Review (pages_manage_posts) and Business Verification. Facebook Groups have no publishing API for apps: Martana prepares posts for manual publishing.",
    docs: "https://developers.facebook.com/docs/pages-api/posts",
  },
  instagram: {
    id: "instagram", name: "Instagram", oauthGroup: "meta", envKeys: ["META_APP_ID", "META_APP_SECRET"],
    scopes: ["instagram_basic", "instagram_content_publish", "instagram_manage_insights", "pages_show_list", "pages_read_engagement"],
    formats: ["Reel (9:16 video)"],
    approvalNote: "Requires an Instagram Business or Creator account linked to a Facebook Page. Own-account publishing works in Development mode; public use needs App Review for instagram_content_publish. Video must be reachable at a public HTTPS URL.",
    docs: "https://developers.facebook.com/docs/instagram-platform/content-publishing",
  },
  tiktok: {
    id: "tiktok", name: "TikTok", oauthGroup: "tiktok", envKeys: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
    scopes: ["user.info.basic", "video.publish", "video.upload"],
    formats: ["vertical video"],
    approvalNote: "Direct Post requires TikTok app review. Until your app passes TikTok's audit, every post is forced to private (SELF_ONLY) visibility. URL-based upload requires a verified domain/URL prefix.",
    docs: "https://developers.tiktok.com/doc/content-posting-api-get-started",
  },
  youtube: {
    id: "youtube", name: "YouTube & Shorts", oauthGroup: "google", envKeys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    scopes: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/yt-analytics.readonly"],
    formats: ["Short (vertical ≤ 3 min)", "video"],
    approvalNote: "Videos uploaded by an API project that has not passed YouTube's compliance audit are locked to private. Default quota is 10,000 units/day and an upload costs about 1,600 units, so about 6 uploads/day until quota is raised. Kids content must be flagged made-for-kids.",
    docs: "https://developers.google.com/youtube/v3/docs/videos/insert",
  },
  pinterest: {
    id: "pinterest", name: "Pinterest", oauthGroup: "pinterest", envKeys: ["PINTEREST_APP_ID", "PINTEREST_APP_SECRET"],
    scopes: ["boards:read", "pins:read", "pins:write", "user_accounts:read"],
    formats: ["video pin", "image pin with link"],
    approvalNote: "New apps start with Trial access: pins created are visible only to you. Standard access requires Pinterest's review of a demo.",
    docs: "https://developers.pinterest.com/docs/api/v5/",
  },
};

export const credsConfigured = (id: PlatformId) => PLATFORMS[id].envKeys.every((k) => !!process.env[k]);
export const baseUrl = () => (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
export const redirectUri = (id: PlatformId) => `${baseUrl()}/api/connect/${PLATFORMS[id].oauthGroup === "meta" ? "meta" : id}/callback`;

// ---------- OAuth: start ----------
export function authUrl(id: PlatformId, state: string): string {
  const p = PLATFORMS[id]; const e = process.env;
  switch (p.oauthGroup) {
    case "meta": return `https://www.facebook.com/${GRAPH}/dialog/oauth?` + new URLSearchParams({
      client_id: e.META_APP_ID!, redirect_uri: redirectUri(id), state, response_type: "code",
      scope: state.startsWith("instagram.") ? PLATFORMS.instagram.scopes.concat(PLATFORMS.facebook.scopes).join(",") : PLATFORMS.facebook.scopes.join(","),
    });
    case "tiktok": return "https://www.tiktok.com/v2/auth/authorize/?" + new URLSearchParams({
      client_key: e.TIKTOK_CLIENT_KEY!, scope: p.scopes.join(","), response_type: "code", redirect_uri: redirectUri(id), state });
    case "google": return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
      client_id: e.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(id), response_type: "code", scope: p.scopes.join(" "),
      access_type: "offline", prompt: "consent", include_granted_scopes: "true", state });
    case "pinterest": return "https://www.pinterest.com/oauth/?" + new URLSearchParams({
      client_id: e.PINTEREST_APP_ID!, redirect_uri: redirectUri(id), response_type: "code", scope: p.scopes.join(","), state });
  }
}

async function json(res: Response) {
  const t = await res.text(); let j: any; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(j).slice(0, 400)}`);
  return j;
}
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const FORM = { "Content-Type": "application/x-www-form-urlencoded" };

export type Tokens = { access_token: string; refresh_token?: string; expires_at?: string; scope?: string };

// ---------- OAuth: callback -> connection rows ----------
export async function completeOAuth(id: PlatformId, code: string, forPlatform: PlatformId = id): Promise<db.Row[]> {
  const e = process.env; const out: db.Row[] = [];
  const save = async (r: { platform: PlatformId; account_id: string; account_name: string; tokens: Tokens; extra?: object }) => {
    const existing = (await db.list("connections", (c) => c.platform === r.platform && c.account_id === r.account_id))[0];
    const patch = { platform: r.platform, account_id: r.account_id, account_name: r.account_name, status: "connected",
      token_enc: encryptSecret(JSON.stringify(r.tokens)), expires_at: r.tokens.expires_at ?? null, last_error: null,
      scopes: PLATFORMS[r.platform].scopes, extra: r.extra ?? {} };
    out.push(existing ? (await db.update("connections", existing.id, patch))! : await db.insert("connections", patch));
  };

  if (id === "facebook" || id === "instagram") {
    const g = `https://graph.facebook.com/${GRAPH}`;
    const short = await json(await fetch(`${g}/oauth/access_token?` + new URLSearchParams({ client_id: e.META_APP_ID!, client_secret: e.META_APP_SECRET!, redirect_uri: redirectUri(id), code })));
    const long = await json(await fetch(`${g}/oauth/access_token?` + new URLSearchParams({ grant_type: "fb_exchange_token", client_id: e.META_APP_ID!, client_secret: e.META_APP_SECRET!, fb_exchange_token: short.access_token })));
    const exp = long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : undefined;
    const pages = await json(await fetch(`${g}/me/accounts?` + new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", access_token: long.access_token })));
    for (const pg of pages.data ?? []) {
      // Page tokens derived from a long-lived user token do not expire.
      if (forPlatform === "facebook") await save({ platform: "facebook", account_id: pg.id, account_name: pg.name, tokens: { access_token: pg.access_token }, extra: { user_token_expires_at: exp } });
      if (forPlatform === "instagram" && pg.instagram_business_account)
        await save({ platform: "instagram", account_id: pg.instagram_business_account.id, account_name: "@" + pg.instagram_business_account.username, tokens: { access_token: pg.access_token }, extra: { page_id: pg.id } });
    }
    if (!out.length) throw new Error(forPlatform === "instagram" ? "No Instagram Business/Creator account linked to a Page you manage was found." : "No Facebook Pages found for this login.");
    return out;
  }
  if (id === "tiktok") {
    const t = await json(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: FORM,
      body: form({ client_key: e.TIKTOK_CLIENT_KEY!, client_secret: e.TIKTOK_CLIENT_SECRET!, code, grant_type: "authorization_code", redirect_uri: redirectUri(id) }) }));
    if (t.error) throw new Error(`TikTok: ${t.error_description || t.error}`);
    const me = await json(await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", { headers: { Authorization: `Bearer ${t.access_token}` } }));
    await save({ platform: "tiktok", account_id: t.open_id, account_name: me.data?.user?.display_name ?? t.open_id,
      tokens: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(), scope: t.scope },
      extra: { refresh_expires_at: new Date(Date.now() + (t.refresh_expires_in ?? 31536000) * 1000).toISOString() } });
    return out;
  }
  if (id === "youtube") {
    const t = await json(await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: FORM,
      body: form({ code, client_id: e.GOOGLE_CLIENT_ID!, client_secret: e.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(id), grant_type: "authorization_code" }) }));
    const ch = await json(await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${t.access_token}` } }));
    const c = ch.items?.[0]; if (!c) throw new Error("This Google account has no YouTube channel.");
    await save({ platform: "youtube", account_id: c.id, account_name: c.snippet.title,
      tokens: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(), scope: t.scope } });
    return out;
  }
  // pinterest
  const basic = Buffer.from(`${e.PINTEREST_APP_ID}:${e.PINTEREST_APP_SECRET}`).toString("base64");
  const t = await json(await fetch("https://api.pinterest.com/v5/oauth/token", { method: "POST", headers: { ...FORM, Authorization: `Basic ${basic}` },
    body: form({ grant_type: "authorization_code", code, redirect_uri: redirectUri(id), continuous_refresh: "true" }) }));
  const me = await json(await fetch("https://api.pinterest.com/v5/user_account", { headers: { Authorization: `Bearer ${t.access_token}` } }));
  await save({ platform: "pinterest", account_id: me.username, account_name: me.username,
    tokens: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(), scope: t.scope } });
  return out;
}

// ---------- Token access + refresh ----------
export function readTokens(conn: db.Row): Tokens { return JSON.parse(decryptSecret(conn.token_enc)); }

export async function freshToken(conn: db.Row): Promise<string> {
  const t = readTokens(conn);
  const soon = t.expires_at && new Date(t.expires_at).getTime() - Date.now() < 10 * 60_000;
  if (!soon) return t.access_token;
  if (!t.refresh_token) { await db.update("connections", conn.id, { status: "needs_reconnect", last_error: "Token expired and platform gave no refresh token" }); throw new Error("Token expired: reconnect required"); }
  const e = process.env; let r: any;
  try {
    if (conn.platform === "tiktok") r = await json(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: FORM,
      body: form({ client_key: e.TIKTOK_CLIENT_KEY!, client_secret: e.TIKTOK_CLIENT_SECRET!, grant_type: "refresh_token", refresh_token: t.refresh_token }) }));
    else if (conn.platform === "youtube") r = await json(await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: FORM,
      body: form({ client_id: e.GOOGLE_CLIENT_ID!, client_secret: e.GOOGLE_CLIENT_SECRET!, grant_type: "refresh_token", refresh_token: t.refresh_token }) }));
    else if (conn.platform === "pinterest") r = await json(await fetch("https://api.pinterest.com/v5/oauth/token", { method: "POST",
      headers: { ...FORM, Authorization: `Basic ${Buffer.from(`${e.PINTEREST_APP_ID}:${e.PINTEREST_APP_SECRET}`).toString("base64")}` },
      body: form({ grant_type: "refresh_token", refresh_token: t.refresh_token }) }));
    else throw new Error("No refresh flow for " + conn.platform);
  } catch (err: any) {
    await db.update("connections", conn.id, { status: "needs_reconnect", last_error: String(err.message).slice(0, 300) });
    throw err;
  }
  const next: Tokens = { ...t, access_token: r.access_token, refresh_token: r.refresh_token ?? t.refresh_token,
    expires_at: new Date(Date.now() + (r.expires_in ?? 3600) * 1000).toISOString() };
  await db.update("connections", conn.id, { token_enc: encryptSecret(JSON.stringify(next)), expires_at: next.expires_at, status: "connected", last_error: null });
  return next.access_token;
}

// ---------- Publishing ----------
export type PublishJob = { videoUrl: string; videoBytes?: () => Promise<Buffer>; title: string; caption: string; hashtags: string[]; link?: string; coverUrl?: string; madeForKids: boolean };
export type PublishResult = { externalId: string; url?: string; visibility: "public" | "private_until_approved"; note?: string };

export async function publish(conn: db.Row, job: PublishJob): Promise<PublishResult> {
  const token = await freshToken(conn);
  const text = [job.caption, job.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" "), job.link].filter(Boolean).join("\n\n");
  const g = `https://graph.facebook.com/${GRAPH}`;
  switch (conn.platform as PlatformId) {
    case "facebook": {
      const r = await json(await fetch(`${g}/${conn.account_id}/videos`, { method: "POST", headers: FORM,
        body: form({ file_url: job.videoUrl, description: text, title: job.title, access_token: token }) }));
      return { externalId: r.id, url: `https://www.facebook.com/${r.id}`, visibility: "public" };
    }
    case "instagram": {
      const c = await json(await fetch(`${g}/${conn.account_id}/media`, { method: "POST", headers: FORM,
        body: form({ media_type: "REELS", video_url: job.videoUrl, caption: text, share_to_feed: "true", access_token: token }) }));
      for (let i = 0; i < 40; i++) {
        const s = await json(await fetch(`${g}/${c.id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`));
        if (s.status_code === "FINISHED") break;
        if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram processing failed: ${s.status}`);
        await new Promise((r) => setTimeout(r, 3000));
      }
      const p = await json(await fetch(`${g}/${conn.account_id}/media_publish`, { method: "POST", headers: FORM, body: form({ creation_id: c.id, access_token: token }) }));
      return { externalId: p.id, visibility: "public" };
    }
    case "tiktok": {
      const r = await json(await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", { method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ post_info: { title: text.slice(0, 2200), privacy_level: "SELF_ONLY", disable_comment: false, disable_duet: true, disable_stitch: true },
          source_info: { source: "PULL_FROM_URL", video_url: job.videoUrl } }) }));
      if (r.error?.code && r.error.code !== "ok") throw new Error(`TikTok: ${r.error.code} ${r.error.message}`);
      return { externalId: r.data.publish_id, visibility: "private_until_approved", note: "TikTok forces private posts until your app passes TikTok's audit" };
    }
    case "youtube": {
      if (!job.videoBytes) throw new Error("YouTube needs the video bytes");
      const buf = await job.videoBytes();
      const meta = { snippet: { title: `${job.title} #Shorts`.slice(0, 100), description: text, tags: job.hashtags.map((h) => h.replace(/^#/, "")).slice(0, 15), categoryId: "1" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: job.madeForKids } };
      const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(buf.length) }, body: JSON.stringify(meta) });
      if (!init.ok) throw new Error(`YouTube init HTTP ${init.status}: ${(await init.text()).slice(0, 300)}`);
      const up = await json(await fetch(init.headers.get("location")!, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: new Uint8Array(buf) }));
      return { externalId: up.id, url: `https://youtube.com/shorts/${up.id}`, visibility: up.status?.privacyStatus === "public" ? "public" : "private_until_approved",
        note: up.status?.privacyStatus !== "public" ? "Unaudited API project: YouTube keeps the upload private" : undefined };
    }
    case "pinterest": {
      const boards = await json(await fetch("https://api.pinterest.com/v5/boards?page_size=25", { headers: { Authorization: `Bearer ${token}` } }));
      const board = (conn.extra?.board_id as string) || boards.items?.[0]?.id; if (!board) throw new Error("Create a Pinterest board first");
      const reg = await json(await fetch("https://api.pinterest.com/v5/media", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ media_type: "video" }) }));
      const buf = await job.videoBytes!();
      const fd = new FormData(); Object.entries(reg.upload_parameters).forEach(([k, v]) => fd.append(k, String(v))); fd.append("file", new Blob([new Uint8Array(buf)]), "video.mp4");
      const upr = await fetch(reg.upload_url, { method: "POST", body: fd }); if (!upr.ok) throw new Error(`Pinterest media upload HTTP ${upr.status}`);
      for (let i = 0; i < 30; i++) { const s = await json(await fetch(`https://api.pinterest.com/v5/media/${reg.media_id}`, { headers: { Authorization: `Bearer ${token}` } }));
        if (s.status === "succeeded") break; if (s.status === "failed") throw new Error("Pinterest video processing failed"); await new Promise((r) => setTimeout(r, 4000)); }
      const pin = await json(await fetch("https://api.pinterest.com/v5/pins", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ board_id: board, title: job.title.slice(0, 100), description: text.slice(0, 800), link: job.link,
          media_source: { source_type: "video_id", media_id: reg.media_id, cover_image_url: job.coverUrl } }) }));
      return { externalId: pin.id, url: `https://www.pinterest.com/pin/${pin.id}/`, visibility: "public", note: "Pins are visible only to you until Pinterest grants Standard access" };
    }
  }
}
