// server.mjs — Standalone adapter for "aanjutawan drama" (website-drama-dracin)
// on Hostinger (Node.js 20, hPanel Node app).
//
// What this file does:
//   * Replaces the Muse daemon layer that used to surround the built bundles:
//     - HTTP server (static client/dist + POST /actions + GET /blobs/:token)
//     - ctx.db      -> libsql SQLite file + Drizzle (schema lives inside the
//                      actions bundle; this adapter only supplies the driver)
//     - ctx.blobs   -> filesystem blob store (index.sqlite + sha256-sharded
//                      objects), same layout the daemon used
//     - ctx.executePrivileged -> the privileged handlers run IN-PROCESS
//                      (no 4 MiB daemon channel, no separate process)
//     - ctx.invalidateQueries -> no-op (client refetches on focus/actions)
//   * Seeds DRAMA_BUZZ_API_KEY into settings (key "dracin_api_key") at startup
//     ONLY when the DB has no key yet. The key is never written to any file
//     other than the app's own app.db, and never logged.
//   * Gates the sensitive actions (saveApiKey, removeApiKey) behind the
//     x-admin-token header, which must equal ADMIN_TOKEN. Without a
//     matching token they return 403.
//     confirmSubscriptionPaid / listSubscriptionsAdmin are NOT gated here:
//     since v22 they validate the DB-stored admin token themselves
//     (setupAdminToken, arg `adminToken`), and the browser client never
//     sends the x-admin-token header — gating them here would 403 every
//     legitimate approval from the Admin page.
//   * Puts the bundled static ffmpeg/ffprobe on PATH so privileged.ts can
//     spawn bare "ffmpeg"/"ffprobe" (it calls them by plain name, via spawn
//     and via `sh -c`). FFMPEG_PATH (dir, or the ffmpeg binary itself)
//     overrides the bundled vendor/ffmpeg directory when set.
//
// What this file does NOT do:
//   * It never reads, prints, or logs the DramaBuzz key value.
//   * It does not rebuild or modify client/dist or server/dist.
//   * It serves nothing except this site, plus POST /admin-api for the
//     admin dashboard (client/dist/dashboard.html, at /dashboard). That API
//     requires the DB-stored admin token on every call.
//
// Required env (see .env.example):
//   DRAMA_BUZZ_API_KEY, STORAGE_DIR, PORT (set by hPanel), ADMIN_TOKEN
// Optional: FFMPEG_PATH, TMPDIR, NODE_ENV

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { chmodSync } from "node:fs";
import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import http from "node:http";
import { tmpdir, userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.join(ROOT, "client", "dist");
const SERVER_DIST = path.join(ROOT, "server", "dist");
try { chmodSync(path.join(ROOT, "vendor", "ffmpeg", "ffmpeg"), 0o755); chmodSync(path.join(ROOT, "vendor", "ffmpeg", "ffprobe"), 0o755); } catch {}
const DRIZZLE_DIR = path.join(ROOT, "drizzle");

// ---------------------------------------------------------------------------
// Config (no secret values are ever logged)
// ---------------------------------------------------------------------------

const PORT = Number(process.env.PORT || 3000);
// A data folder inside a web root is wiped whenever that site is
// redeployed (that is how every customer record was lost on 2026-12-20,
// when aanjutawan.pro was redeployed and took public_html/drama/data with
// it). Such a STORAGE_DIR is therefore never used: the data lives in
// SAFE_STORAGE_DIR (default ~/drama-data) instead, outside every web root.
// The account's real home comes from the passwd entry: under Hostinger's
// lsnode, $HOME points at the site folder, not the account home.
const SAFE_STORAGE_DIR = path.resolve(
  process.env.SAFE_STORAGE_DIR || path.join(userInfo().homedir, "drama-data"),
);
const REQUESTED_STORAGE_DIR = path.resolve(
  process.env.STORAGE_DIR || path.join(ROOT, "data"),
);
const STORAGE_DIR_IS_UNSAFE =
  REQUESTED_STORAGE_DIR.split(path.sep).includes("public_html") ||
  REQUESTED_STORAGE_DIR.startsWith(ROOT + path.sep);
const STORAGE_DIR = STORAGE_DIR_IS_UNSAFE ? SAFE_STORAGE_DIR : REQUESTED_STORAGE_DIR;
const DB_PATH = path.join(STORAGE_DIR, "app.db");
const BLOBS_DIR = path.join(STORAGE_DIR, "blobs");
const BLOB_INDEX_PATH = path.join(BLOBS_DIR, "index.sqlite");
const ADMIN_TOKEN = (process.env.ADMIN_TOKEN || "").trim();
const ENV_API_KEY = (process.env.DRAMA_BUZZ_API_KEY || "").replace(/\s+/g, "");
const NODE_ENV = process.env.NODE_ENV || "development";

// Actions that must never run without the admin token. In Muse these sat
// behind daemon auth; standalone they would otherwise be public.
// NOTE (v22): confirmSubscriptionPaid is deliberately NOT in this set —
// the action itself now requires the DB-stored admin token (arg
// `adminToken`, checked by requireAdmin in actions.ts), and the browser
// client never sends the x-admin-token header, so gating it here would
// reject every approval from the Admin page with 403.
const ADMIN_ACTIONS = new Set([
  "saveApiKey",
  "removeApiKey",
]);

function log(...args) {
  console.log(`[drama] ${new Date().toISOString()}`, ...args);
}

// ---------------------------------------------------------------------------
// ffmpeg / ffprobe on PATH
// privileged.ts spawns bare "ffmpeg" / "ffprobe" (spawn + `sh -c`), so the
// only correct fix without touching the bundle is PATH. FFMPEG_PATH may be
// a directory containing the binaries, or the ffmpeg binary itself.
// ---------------------------------------------------------------------------

function resolveFfmpegDir() {
  const fromEnv = (process.env.FFMPEG_PATH || "").trim();
  if (fromEnv && fromEnv !== "ffmpeg") {
    const p = path.resolve(fromEnv);
    try {
      if (existsSync(p) && statSyncIsFile(p)) return path.dirname(p);
      if (existsSync(p)) return p;
    } catch {
      // fall through to bundled copy
    }
  }
  const bundled = path.join(ROOT, "vendor", "ffmpeg");
  if (existsSync(path.join(bundled, "ffmpeg"))) return bundled;
  if (fromEnv && existsSync(path.join(fromEnv, "ffmpeg"))) return fromEnv;
  return null;
}

import { statSync } from "node:fs";
function statSyncIsFile(p) {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

const ffmpegDir = resolveFfmpegDir();
if (ffmpegDir) {
  process.env.PATH = `${ffmpegDir}${path.delimiter}${process.env.PATH || ""}`;
  log(`ffmpeg dir on PATH: ${ffmpegDir}`);
} else {
  log(
    "WARNING: no ffmpeg found (vendor/ffmpeg missing and FFMPEG_PATH unset) — " +
      "HEVC transcode / iDrama prepare will fail until ffmpeg is installed.",
  );
}
if (process.env.TMPDIR) {
  // Node's os.tmpdir() honours TMPDIR on Linux; privileged job dirs live
  // under tmpdir()/aanjutawan-media-jobs. Ensure it exists.
  await mkdir(process.env.TMPDIR, { recursive: true }).catch(() => {});
  log(`TMPDIR: ${process.env.TMPDIR} (tmpdir()=${tmpdir()})`);
}

// ---------------------------------------------------------------------------
// Imports that need the env above (dynamic, after PATH is set)
// ---------------------------------------------------------------------------

const { createClient } = await import("@libsql/client");
const { drizzle } = await import("drizzle-orm/libsql");
const { Actions } = await import(path.join(SERVER_DIST, "actions.js"));
const privilegedMod = await import(path.join(SERVER_DIST, "privileged.js"));
const privilegedHandlers = privilegedMod.handlers;

if (!Actions || typeof Actions !== "object") {
  throw new Error("server/dist/actions.js did not export Actions");
}
const ACTION_NAMES = Object.keys(Actions);
log(`loaded ${ACTION_NAMES.length} actions from server/dist/actions.js`);

// ---------------------------------------------------------------------------
// SQLite (app.db) + Drizzle + migrations
// ---------------------------------------------------------------------------

await mkdir(STORAGE_DIR, { recursive: true });
const dbClient = createClient({ url: `file:${DB_PATH}` });
await dbClient.execute("PRAGMA journal_mode=WAL");
await dbClient.execute("PRAGMA busy_timeout = 5000");
await dbClient.execute("PRAGMA foreign_keys = ON");
const db = drizzle(dbClient);

async function tableExists(name) {
  const r = await dbClient.execute({
    sql: "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
    args: [name],
  });
  return r.rows.length > 0;
}

async function runMigrationFile(file) {
  const sql = await readFile(path.join(DRIZZLE_DIR, file), "utf8");
  const cleaned = sql
    .split("\n")
    .filter((l) => !l.trimStart().startsWith("-->"))
    .join("\n");
  // libsql executeMultiple runs a multi-statement script.
  if (typeof dbClient.executeMultiple === "function") {
    await dbClient.executeMultiple(cleaned);
  } else {
    for (const stmt of cleaned.split(";")) {
      if (stmt.trim()) await dbClient.execute(stmt);
    }
  }
  log(`migration applied: ${file}`);
}

async function migrateIfNeeded() {
  const files = (await readdir(DRIZZLE_DIR))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (!(await tableExists("settings"))) {
    // Fresh DB: run every migration in order (0001 creates the legacy
    // `entries` table, 0002 replaces it with the real tables).
    for (const f of files) await runMigrationFile(f);
  } else if (!(await tableExists("catalog_cache"))) {
    await runMigrationFile("0003_add_catalog_cache_table.sql");
    if (!(await tableExists("member_sessions"))) {
      await runMigrationFile("0004_payment_method_member_sessions.sql");
    }
  } else if (!(await tableExists("member_sessions"))) {
    // v22: adds subscriptions.payment_method + the member_sessions table.
    // Existing DBs (deployed at v21) must get it on restart, otherwise
    // startSubscription / loginMember fail with SQL errors.
    await runMigrationFile("0004_payment_method_member_sessions.sql");
  } else {
    log("migrations: schema already present, nothing to run");
  }
  for (const t of ["settings", "subscriptions", "favorites", "history", "catalog_cache", "member_sessions"]) {
    if (!(await tableExists(t))) throw new Error(`migration incomplete: table ${t} missing`);
  }
}

await migrateIfNeeded();

// Seed the DramaBuzz key from env ONLY when the DB has no key yet.
// DB wins when it already has one (same precedence the app has always had).
// The value is never logged.
let keyConfigured = false;
{
  const rows = await dbClient.execute({
    sql: "SELECT value FROM settings WHERE key='dracin_api_key' LIMIT 1",
    args: [],
  });
  const dbKey = (rows.rows[0]?.value || "").replace(/\s+/g, "");
  if (dbKey) {
    keyConfigured = true;
    log("DramaBuzz key: already present in app.db (env key ignored)");
  } else if (ENV_API_KEY) {
    await dbClient.execute({
      sql: "INSERT INTO settings(key, value) VALUES('dracin_api_key', ?)",
      args: [ENV_API_KEY],
    });
    keyConfigured = true;
    log("DramaBuzz key: seeded into app.db from DRAMA_BUZZ_API_KEY env var");
  } else {
    log(
      "WARNING: no DramaBuzz key in app.db and DRAMA_BUZZ_API_KEY is empty — " +
        "catalog actions will answer 'belum terhubung' until a key is set.",
    );
  }
}

// ---------------------------------------------------------------------------
// Blob store (filesystem, same layout as the Muse daemon)
//   index:  blobs/index.sqlite  (table `blobs`)
//   object: blobs/objects/<sha256(key)[0:2]>/<sha256(key)>
//   URL:    ./blobs/<base64url(key)>   (reversible token, same as daemon)
// ---------------------------------------------------------------------------

await mkdir(path.join(BLOBS_DIR, "objects"), { recursive: true });
const blobClient = createClient({ url: `file:${BLOB_INDEX_PATH}` });
await blobClient.execute("PRAGMA journal_mode=WAL");
await blobClient.execute("PRAGMA busy_timeout = 5000");
await blobClient.execute(
  `CREATE TABLE IF NOT EXISTS blobs (
     key TEXT PRIMARY KEY,
     content_type TEXT,
     size_bytes INTEGER,
     etag TEXT,
     visibility TEXT,
     created_at_ms INTEGER,
     updated_at_ms INTEGER,
     object_id TEXT
   )`,
);

function sha256Hex(s) {
  return createHash("sha256").update(s).digest("hex");
}
function objectPathFor(key) {
  const h = sha256Hex(key);
  return path.join(BLOBS_DIR, "objects", h.slice(0, 2), h);
}
function encodeBlobToken(key) {
  return Buffer.from(key, "utf8").toString("base64url");
}
function decodeBlobToken(token) {
  return Buffer.from(token, "base64url").toString("utf8");
}
function toBuffer(data) {
  if (Buffer.isBuffer(data)) return data;
  if (typeof data === "string") return Buffer.from(data, "utf8");
  if (data instanceof Uint8Array) return Buffer.from(data);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  return Buffer.from(String(data));
}

const blobs = {
  async put(key, data, opts = {}) {
    const buf = toBuffer(data);
    const objPath = objectPathFor(key);
    await mkdir(path.dirname(objPath), { recursive: true });
    await writeFile(objPath, buf);
    const now = Date.now();
    const etag = createHash("sha256").update(buf).digest("hex");
    await blobClient.execute({
      sql: `INSERT INTO blobs(key, content_type, size_bytes, etag, visibility,
              created_at_ms, updated_at_ms, object_id)
            VALUES(?, ?, ?, ?, 'public', ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              content_type=excluded.content_type,
              size_bytes=excluded.size_bytes,
              etag=excluded.etag,
              updated_at_ms=excluded.updated_at_ms,
              object_id=excluded.object_id`,
      args: [
        key,
        opts.contentType || "application/octet-stream",
        buf.length,
        etag,
        now,
        now,
        sha256Hex(key),
      ],
    });
  },

  async get(key) {
    const head = await this.head(key);
    if (!head) return null;
    return readFile(objectPathFor(key));
  },

  getUrl(key) {
    return `./blobs/${encodeBlobToken(key)}`;
  },

  async head(key) {
    const r = await blobClient.execute({
      sql: "SELECT key, content_type, size_bytes, etag FROM blobs WHERE key=?",
      args: [key],
    });
    const row = r.rows[0];
    if (!row) return null;
    return {
      key: row.key,
      contentType: row.content_type,
      size: row.size_bytes,
      etag: row.etag,
    };
  },

  async delete(key) {
    await rm(objectPathFor(key), { force: true }).catch(() => {});
    await blobClient.execute({
      sql: "DELETE FROM blobs WHERE key=?",
      args: [key],
    });
  },

  async list(prefix = "") {
    const r = await blobClient.execute({
      sql: "SELECT key FROM blobs WHERE key LIKE ? ORDER BY key",
      args: [`${prefix}%`],
    });
    return r.rows.map((row) => row.key);
  },
};

// ---------------------------------------------------------------------------
// Privileged handlers, in-process
// The daemon used to run these in a separate process over a ~4 MiB channel;
// here the same contract objects are validated with zod and the handler
// runs directly. Contract lookup is by name (the Actions bundle and the
// privileged bundle were built from the same source, so names match).
// ---------------------------------------------------------------------------

const privByName = new Map();
for (const entry of Object.values(privilegedHandlers.entries || {})) {
  if (entry?.contract?.name) privByName.set(entry.contract.name, entry);
}
log(`loaded ${privByName.size} privileged handlers (in-process)`);

async function executePrivileged(contract, args) {
  const name = contract?.name;
  const entry = (contract && privByName.get(name)) || null;
  if (!entry) throw new Error(`Kontrak privileged tidak dikenal: ${name || "?"}`);
  const parsedReq = entry.contract.request.safeParse(args ?? {});
  if (!parsedReq.success) {
    throw new Error(`Argumen privileged tidak valid (${name}): ${parsedReq.error.message}`);
  }
  const timeoutMs = entry.contract.timeoutMs || 60000;
  const result = await Promise.race([
    entry.handler(parsedReq.data),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Privileged ${name} melewati batas ${timeoutMs} ms`)), timeoutMs),
    ),
  ]);
  const parsedRes = entry.contract.response.safeParse(result);
  if (!parsedRes.success) {
    throw new Error(`Respons privileged tidak valid (${name}): ${parsedRes.error.message}`);
  }
  return parsedRes.data;
}

// ---------------------------------------------------------------------------
// ctx per request (only what the app actually uses)
// ---------------------------------------------------------------------------

function makeCtx(req) {
  return {
    slug: "website-drama-dracin",
    invocationId: randomUUID(),
    spaceDir: ROOT,
    db: () => db,
    blobs,
    executePrivileged,
    invalidateQueries: () => {},
  };
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".m3u8": "application/vnd.apple.mpegurl",
  ".ts": "video/mp2t",
  ".vtt": "text/vtt; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(body);
}

function sendError(res, status, message, code) {
  sendJson(res, status, { error: { message, code: code || "error", status } });
}

function readBody(req, maxBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error("Body permintaan terlalu besar."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function serveStatic(req, res, pathname) {
  // SPA: unknown non-API paths fall back to index.html.
  let file = path.join(CLIENT_DIST, decodeURIComponent(pathname));
  if (!file.startsWith(CLIENT_DIST)) return sendError(res, 403, "Forbidden", "forbidden");
  try {
    const st = await stat(file);
    if (st.isDirectory()) file = path.join(file, "index.html");
  } catch {
    file = path.join(CLIENT_DIST, "index.html");
  }
  try {
    const data = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const headers = {
      "content-type": MIME[ext] || "application/octet-stream",
      "content-length": data.length,
    };
    if (file.includes(`${path.sep}assets${path.sep}`)) {
      headers["cache-control"] = "public, max-age=31536000, immutable";
    } else if (ext === ".html") {
      headers["cache-control"] = "no-cache";
    }
    res.writeHead(200, headers);
    res.end(data);
  } catch {
    sendError(res, 404, "Tidak ditemukan.", "not_found");
  }
}

async function serveBlob(req, res, token) {
  let key;
  try {
    key = decodeBlobToken(token);
  } catch {
    return sendError(res, 404, "Blob tidak ditemukan.", "not_found");
  }
  // Keys are server-generated relative POSIX paths; reject anything odd.
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    return sendError(res, 404, "Blob tidak ditemukan.", "not_found");
  }
  const head = await blobs.head(key).catch(() => null);
  if (!head) return sendError(res, 404, "Blob tidak ditemukan.", "not_found");
  const objPath = objectPathFor(key);
  let size;
  try {
    size = (await stat(objPath)).size;
  } catch {
    return sendError(res, 404, "Blob tidak ditemukan.", "not_found");
  }
  const headers = {
    "content-type": head.contentType || "application/octet-stream",
    "content-security-policy": "sandbox",
    "x-content-type-options": "nosniff",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=31536000",
  };
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start < size && end >= start) {
        headers["content-range"] = `bytes ${start}-${end}/${size}`;
        headers["content-length"] = end - start + 1;
        res.writeHead(206, headers);
        createReadStream(objPath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(416, { "content-range": `bytes */${size}` });
    res.end();
    return;
  }
  headers["content-length"] = size;
  res.writeHead(200, headers);
  createReadStream(objPath).pipe(res);
}

function adminTokenOk(req) {
  const token = req.headers["x-admin-token"];
  if (!ADMIN_TOKEN || typeof token !== "string" || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(ADMIN_TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handleActions(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendError(res, 400, "Body JSON tidak valid.", "bad_request");
  }
  const { action, args } = body || {};
  if (typeof action !== "string" || !action) {
    return sendError(res, 400, "Field 'action' wajib diisi.", "bad_request");
  }
  const def = Actions[action];
  if (!def || def.__brand !== "@hatch/space-sdk/action/v1") {
    return sendError(res, 404, `Action tidak dikenal: ${action}`, "not_found");
  }
  if (ADMIN_ACTIONS.has(action) && !adminTokenOk(req)) {
    return sendError(
      res,
      403,
      "Aksi admin ini memerlukan header x-admin-token yang valid.",
      "forbidden",
    );
  }
  // Validate request args with the action's own zod schema.
  const parsedArgs = def.request.safeParse(args ?? {});
  if (!parsedArgs.success) {
    return sendError(res, 400, `Argumen tidak valid: ${parsedArgs.error.message}`, "bad_request");
  }
  try {
    const ctx = makeCtx(req);
    const result = await def.handler(ctx, parsedArgs.data);
    const parsedRes = def.response.safeParse(result);
    if (!parsedRes.success) {
      log(`WARNING: response schema mismatch for ${action}: ${parsedRes.error.message}`);
      return sendError(res, 500, "Respons server tidak valid.", "internal");
    }
    sendJson(res, 200, { data: parsedRes.data });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Terjadi kesalahan di server.";
    log(`action ${action} failed: ${message}`);
    sendError(res, 500, message, "internal");
  }
}

// ---------------------------------------------------------------------------
// Admin dashboard API (POST /admin-api) — used by client/dist/dashboard.html.
// Lives in the adapter because the actions bundle cannot be rebuilt outside
// the original toolchain. Every call must carry the DB-stored admin token
// (settings key "admin_token", the same token as the #admin page).
// ---------------------------------------------------------------------------

const DAY_MS = 86400000;
const SUB_DAYS = 30;
const SUB_PRICE = 35000;
let adminFailures = [];

function normalizeWa(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  return d;
}

async function storedAdminToken() {
  const r = await dbClient.execute({
    sql: "SELECT value FROM settings WHERE key = 'admin_token' LIMIT 1",
    args: [],
  });
  const v = r.rows[0]?.value;
  return typeof v === "string" && v ? v : null;
}

async function adminApiTokenOk(token) {
  const stored = await storedAdminToken();
  if (!stored || typeof token !== "string" || !token) return false;
  const a = createHash("sha256").update(token).digest();
  const b = createHash("sha256").update(stored).digest();
  return timingSafeEqual(a, b);
}

function cleanText(v, max) {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
}

function subRowOut(r, now) {
  const expiresAt = r.expires_at == null ? null : Number(r.expires_at);
  const startsAt = r.starts_at == null ? null : Number(r.starts_at);
  let state = String(r.status);
  if (state === "active" && expiresAt != null && expiresAt <= now) state = "expired";
  return {
    id: Number(r.id),
    name: String(r.name),
    whatsapp: String(r.whatsapp),
    paymentMethod: r.payment_method == null ? null : String(r.payment_method),
    priceIdr: Number(r.price_idr),
    state,
    createdAt: Number(r.created_at),
    startsAt,
    expiresAt,
    daysLeft:
      state === "active" && expiresAt != null ? Math.ceil((expiresAt - now) / DAY_MS) : null,
  };
}

async function getSub(id) {
  const r = await dbClient.execute({
    sql: "SELECT * FROM subscriptions WHERE id = ? LIMIT 1",
    args: [id],
  });
  return r.rows[0] || null;
}

async function adminApi(body) {
  const op = body?.op;
  const now = Date.now();
  const id = Number.isInteger(body?.id) && body.id > 0 ? body.id : null;
  const needSub = async () => {
    if (!id) throw Object.assign(new Error("ID pesanan tidak valid."), { status: 400 });
    const row = await getSub(id);
    if (!row) throw Object.assign(new Error("Pesanan tidak ditemukan (mungkin sudah dihapus)."), { status: 404 });
    return row;
  };
  switch (op) {
    case "list": {
      const r = await dbClient.execute("SELECT * FROM subscriptions ORDER BY id DESC");
      const s = await dbClient.execute(
        "SELECT (SELECT COUNT(*) FROM member_sessions) AS sessions, (SELECT COUNT(*) FROM settings WHERE key = 'dracin_api_key') AS has_key",
      );
      return {
        now,
        subscriptions: r.rows.map((row) => subRowOut(row, now)),
        sessions: Number(s.rows[0]?.sessions || 0),
        apiKeyConfigured: Number(s.rows[0]?.has_key || 0) > 0,
      };
    }
    case "approve": {
      const row = await needSub();
      if (row.status !== "pending") throw Object.assign(new Error("Pesanan ini sudah tidak menunggu persetujuan."), { status: 409 });
      await dbClient.execute({
        sql: "UPDATE subscriptions SET status = 'active', starts_at = ?, expires_at = ? WHERE id = ?",
        args: [now, now + SUB_DAYS * DAY_MS, id],
      });
      return { ok: true };
    }
    case "extend": {
      const row = await needSub();
      const days = Number(body?.days);
      if (!Number.isInteger(days) || days < 1 || days > 3660) {
        throw Object.assign(new Error("Jumlah hari harus 1–3660."), { status: 400 });
      }
      const cur = row.expires_at == null ? null : Number(row.expires_at);
      const base = row.status === "active" && cur != null && cur > now ? cur : now;
      const starts = row.status === "active" && cur != null && cur > now && row.starts_at != null ? Number(row.starts_at) : now;
      await dbClient.execute({
        sql: "UPDATE subscriptions SET status = 'active', starts_at = ?, expires_at = ? WHERE id = ?",
        args: [starts, base + days * DAY_MS, id],
      });
      return { ok: true };
    }
    case "update": {
      const row = await needSub();
      const name = cleanText(body?.name, 80);
      const wa = cleanText(body?.whatsapp, 20);
      const method = body?.paymentMethod === "" ? null : cleanText(body?.paymentMethod, 40);
      if (!name || name.length < 2) throw Object.assign(new Error("Nama minimal 2 huruf."), { status: 400 });
      if (!wa || normalizeWa(wa).length < 9) throw Object.assign(new Error("Nomor WhatsApp tidak valid."), { status: 400 });
      let expiresAt = row.expires_at == null ? null : Number(row.expires_at);
      if (body?.expiresAt != null && body.expiresAt !== "") {
        const t = Date.parse(String(body.expiresAt));
        if (!Number.isFinite(t)) throw Object.assign(new Error("Tanggal berakhir tidak valid."), { status: 400 });
        if (row.status !== "active") throw Object.assign(new Error("Tanggal berakhir hanya bisa diubah untuk langganan yang sudah disetujui."), { status: 400 });
        expiresAt = t;
      }
      const oldWa = normalizeWa(String(row.whatsapp));
      await dbClient.execute({
        sql: "UPDATE subscriptions SET name = ?, whatsapp = ?, payment_method = ?, expires_at = ? WHERE id = ?",
        args: [name, wa, method, expiresAt, id],
      });
      // Keep the member's open sessions pointing at the right number/name.
      await dbClient.execute({
        sql: "UPDATE member_sessions SET whatsapp = ?, name = ? WHERE whatsapp = ?",
        args: [normalizeWa(wa), name, oldWa],
      });
      return { ok: true };
    }
    case "create": {
      const name = cleanText(body?.name, 80);
      const wa = cleanText(body?.whatsapp, 20);
      const method = cleanText(body?.paymentMethod, 40);
      const days = body?.days == null ? SUB_DAYS : Number(body.days);
      const activate = body?.activate !== false;
      if (!name || name.length < 2) throw Object.assign(new Error("Nama minimal 2 huruf."), { status: 400 });
      if (!wa || normalizeWa(wa).length < 9) throw Object.assign(new Error("Nomor WhatsApp tidak valid."), { status: 400 });
      if (!Number.isInteger(days) || days < 1 || days > 3660) throw Object.assign(new Error("Jumlah hari harus 1–3660."), { status: 400 });
      const r = await dbClient.execute({
        sql: "INSERT INTO subscriptions (name, whatsapp, payment_method, price_idr, status, starts_at, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        args: [name, wa, method, SUB_PRICE, activate ? "active" : "pending", activate ? now : null, activate ? now + days * DAY_MS : null, now],
      });
      return { ok: true, id: Number(r.lastInsertRowid) };
    }
    case "delete": {
      const row = await needSub();
      await dbClient.execute({ sql: "DELETE FROM subscriptions WHERE id = ?", args: [id] });
      const wa = normalizeWa(String(row.whatsapp));
      const rest = await dbClient.execute("SELECT whatsapp FROM subscriptions");
      if (!rest.rows.some((x) => normalizeWa(String(x.whatsapp)) === wa)) {
        await dbClient.execute({ sql: "DELETE FROM member_sessions WHERE whatsapp = ?", args: [wa] });
      }
      return { ok: true };
    }
    default:
      throw Object.assign(new Error("Operasi tidak dikenal."), { status: 400 });
  }
}

async function handleAdminApi(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req, 64 * 1024));
  } catch {
    return sendError(res, 400, "Body JSON tidak valid.", "bad_request");
  }
  // Light brute-force brake: at most 10 wrong tokens per minute.
  const now = Date.now();
  adminFailures = adminFailures.filter((t) => now - t < 60000);
  if (adminFailures.length >= 10) {
    return sendError(res, 429, "Terlalu banyak percobaan token. Tunggu 1 menit.", "rate_limited");
  }
  if (!(await adminApiTokenOk(body?.adminToken))) {
    adminFailures.push(now);
    return sendError(res, 401, "Token admin salah.", "unauthorized");
  }
  try {
    const data = await adminApi(body);
    if (body?.op && body.op !== "list") log(`admin-api ${body.op} ok${body.id ? ` (id ${body.id})` : ""}`);
    sendJson(res, 200, { data });
  } catch (e) {
    const status = e && typeof e.status === "number" ? e.status : 500;
    const message = e instanceof Error ? e.message : "Terjadi kesalahan di server.";
    if (status === 500) log(`admin-api ${body?.op} failed: ${message}`);
    sendError(res, status, message, status === 500 ? "internal" : "bad_request");
  }
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;
    if (pathname === "/healthz") {
      return sendJson(res, 200, {
        ok: true,
        actions: ACTION_NAMES.length,
        privilegedHandlers: privByName.size,
        node: process.version,
        env: NODE_ENV,
        keyConfigured,
        adminTokenConfigured: Boolean(ADMIN_TOKEN),
        ffmpegDir: ffmpegDir || null,
        storageDir: STORAGE_DIR,
      });
    }
    if (pathname === "/admin-api") {
      if (req.method !== "POST") return sendError(res, 405, "Gunakan POST /admin-api.", "method_not_allowed");
      return await handleAdminApi(req, res);
    }
    if (pathname === "/dashboard" || pathname === "/dashboard/") {
      return await serveStatic(req, res, "/dashboard.html");
    }
    if (pathname === "/actions" || pathname === "./actions") {
      if (req.method !== "POST") return sendError(res, 405, "Gunakan POST /actions.", "method_not_allowed");
      return await handleActions(req, res);
    }
    if (pathname.startsWith("/blobs/")) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        return sendError(res, 405, "Gunakan GET /blobs/:token.", "method_not_allowed");
      }
      return await serveBlob(req, res, pathname.slice("/blobs/".length));
    }
    if (req.method === "GET" || req.method === "HEAD") {
      return await serveStatic(req, res, pathname);
    }
    return sendError(res, 405, "Metode tidak diizinkan.", "method_not_allowed");
  } catch (e) {
    log("request error:", e instanceof Error ? e.message : e);
    if (!res.headersSent) sendError(res, 500, "Terjadi kesalahan di server.", "internal");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  log(`aanjutawan drama listening on 0.0.0.0:${PORT} (NODE_ENV=${NODE_ENV})`);
  log(`storage: ${STORAGE_DIR} | db: ${DB_PATH}`);
  if (STORAGE_DIR_IS_UNSAFE) {
    log(
      `WARNING: STORAGE_DIR ${REQUESTED_STORAGE_DIR} is inside a web root or the app folder ` +
        `(wiped on redeploy); using ${STORAGE_DIR} instead. Set STORAGE_DIR to ${SAFE_STORAGE_DIR} to silence this.`,
    );
  }
  log(`key configured: ${keyConfigured} | admin token configured: ${Boolean(ADMIN_TOKEN)}`);
  if (!ADMIN_TOKEN) {
    log("WARNING: ADMIN_TOKEN is empty — saveApiKey/removeApiKey/confirmSubscriptionPaid will always return 403.");
  }
  log("ready");
});
