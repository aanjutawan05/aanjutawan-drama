// Actions for aanjutawan drama.
//
// The catalog (search, trending, detail, episodes, stream URLs) is fetched
// live from DramaBuzz (https://api.dramabuzz.sbs). The owner pastes their
// DramaBuzz key into the in-app settings form; the key is stored server-side
// in the settings table and is never returned to the client in full.
//
// DramaBuzz is an umbrella: `GET /api/status?key=...` lists all 47 platforms
// (name, status, docs/API host). The provider picker is driven by that list —
// every platform is shown, including the ones DramaBuzz marks maintenance.
//
// Per the owner's instruction, every provider is first tried through ONE
// uniform pattern with the same stored key (sent both as the `x-token`
// header and as the `code` query param):
//   https://{host}/api/{provider}/trending|browse|search|detail|allepisode
// That pattern is DramaBox's native API, so DramaBox works through it
// directly. Live probing (2026-12-06) showed most other hosts answer it with
// 404 — each platform really runs its own API layout — so every provider
// whose official docs (each host's api.html) describe a working pattern
// now has a bespoke adapter built from those docs and verified live:
// ShortMax, GoodShort, NetShort, DramaWave, ReelShort, FlexTV, PineDrama,
// Melolo, StarShort, FreeReels, FunDrama, MicroDrama, DotDrama, RapidTV,
// DramaBite, CubeTV, FlareFlow, SerialPlus, ShortsWave, Reelife,
// TopDrama, Vigloo, FlickReels, ReelBuzz, HappyShort, StardustTV,
// StoryReel, VibeShort, MoboReels, RaptDrama. FunDrama/DotDrama/RapidTV
// obfuscate field names with a stable per-provider scramble; their
// verified key maps live in anyItemToDrama. RapidTV's per-episode
// endpoints do not know its catalog ids, but each catalog record
// carries one direct MP4 (fbeer) that plays as the title's video.
// GoodShort plays through /batchload filePath playlists (its
// /chapters tokens are expired). Muse, Saros and ZebraShort reject the
// DramaBuzz key itself (their x-token is issued separately), Velolo's
// documented endpoints answer null, and TopDrama's server currently
// answers 500 — those keep the uniform attempt or their documented
// pattern and surface their own honest, provider-scoped error; no
// provider is ever hidden and no catalog data is ever fabricated.
// DracinAPI is no longer used (all of its endpoints answer HTTP 404).
//
// Reliability: every provider fetch goes through buzzFetch, which retries
// timeouts, network errors, and HTTP 5xx/429 automatically with backoff.
// Catalog reads (home, browse, search, genre) use a tighter budget (20s per
// attempt, 1 retry): the old 45s × 3 attempts could stack past the action
// time limit on a slow host and kill the whole request, which is exactly
// what produced the "DramaBuzz tidak merespons" home error. Detail/episode/
// play calls keep the generous 45s default.
//
// Catalog cache: every successful home/browse/search/genre/search-all
// response is stored in the catalog_cache table for 15 minutes. A fresh
// entry is served without calling the provider at all; when the provider is
// slow or fails, the last stored copy is served instead with stale=true
// (the client labels it "data terakhir") — an error screen only appears
// when nothing was ever cached. A `forceRefresh` request skips the fresh
// read so the Coba Lagi button always makes a real live attempt.
//
// Media proxy: the browser NEVER contacts a DramaBuzz provider host
// directly — not the *.goodbos.online API hosts, not api.dramabuzz.sbs,
// and not the provider media CDNs. Every provider call happens inside
// these server actions. Playback and downloads run through short-lived
// media sessions (see the "Server-side media proxy" section): hls.js
// fetches every playlist/segment through the proxyMediaSegment action,
// direct MP4 files are copied into this artifact's own blob storage by
// prepareMediaFile, HLS episodes are assembled into one file on the
// server by prepareHlsDownload, and native-HLS browsers get a playlist
// whose segments were copied to blob storage by prepareNativePlaylist.
// Direct files a phone browser cannot decode are prepared server-side
// before the copy (see advanceFilePrepare and server/src/privileged.ts):
// Melolo's MP4s are CENC-encrypted — its play response carries the
// content key per quality — and HEVC-encoded, and Android Chrome/WebView
// decodes neither the encryption nor HEVC; the privileged step decrypts
// with the provider's key and transcodes HEVC to H.264 via ffmpeg.
// Playback/download therefore present as plain links/fetches against this
// site's own origin only, so no per-provider-host access prompt can ever
// be triggered by the page.
//
// Catalog scale: browseCatalog pages through each provider's full catalog
// (DramaBox /browse hasNext envelope, FlexTV /api/drama/list paging with a
// real total, NetShort /api/home/{page}, GoodShort /home?page=, plus the
// single-shot lists ShortMax/ReelShort/DramaWave expose), and
// searchAllProviders fans one keyword out to every active provider at once,
// keeping each provider's results — and each provider's failure — separate.
//
// Local state (subscriptions, favorites, history) lives in the artifact DB.

import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import { and, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { Privileged } from "@space/privileged";

const STATUS_BASE = "https://api.dramabuzz.sbs";
const SUBSCRIPTION_PRICE_IDR = 35000;
const SUBSCRIPTION_DAYS = 30;
const FREE_PREVIEW_EPISODES = 2;
// A browser-like UA: the goodbos.online hosts sit behind Cloudflare, which
// rejects some non-browser user agents with HTTP 403.
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

const dramaItem = z.object({
  id: z.string(),
  provider: z.string(),
  title: z.string(),
  cover: z.string().nullable(),
  rating: z.number().nullable(),
  episodes: z.number().nullable(),
  genre: z.string().nullable(),
  language: z.string().nullable(),
});

const catalogStatus = z.enum(["ok", "not_connected", "api_error"]);

// Catalog payloads are what gets stored in the catalog cache; the action
// responses extend them with `stale` (served from an expired cache entry
// because the provider failed) and `cachedAt` (epoch ms of the live fetch
// the data came from, null when the response is a live error).
const listPayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  items: z.array(dramaItem),
  hasMore: z.boolean(),
});

const listResponse = listPayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

const homePayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  sections: z.array(
    z.object({ title: z.string(), items: z.array(dramaItem) }),
  ),
});

const homeResponse = homePayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

const browsePayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  items: z.array(dramaItem),
  hasMore: z.boolean(),
  totalCount: z.number().nullable(),
});

const browseResponse = browsePayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

// The categories a provider ACTUALLY has: names are the provider's own
// genre/tag names found in its catalog (never an invented list), with
// `count` = how many catalog titles carried the tag in the scanned pages
// (null when the provider's own category list reports no counts, e.g.
// PineDrama's native categories).
const categoriesPayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  categories: z.array(
    z.object({ name: z.string(), count: z.number().nullable() }),
  ),
});

const categoriesResponse = categoriesPayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

const searchGroup = z.object({
  provider: z.string(),
  name: z.string(),
  status: catalogStatus,
  message: z.string().nullable(),
  items: z.array(dramaItem),
});

const searchAllPayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  totalResults: z.number(),
  groups: z.array(searchGroup),
});

const searchAllResponse = searchAllPayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

// Home "Koleksi Bertema": the four story themes viewers ask for, each a
// rail of real titles from the selected provider (matched on the
// provider's own genre tags and title words — see getThemedCollections).
const themedPayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  collections: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      items: z.array(dramaItem),
    }),
  ),
});

const themedResponse = themedPayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

// Home "Rekomendasi Untukmu": titles from the selected provider matched
// to the themes in the viewer's own watch history + favorites.
// `basedOn` names the seed titles used, so the UI can say why.
const recommendationsPayload = z.object({
  status: catalogStatus,
  message: z.string().nullable(),
  items: z.array(dramaItem),
  basedOn: z.array(z.string()),
});

const recommendationsResponse = recommendationsPayload.extend({
  stale: z.boolean(),
  cachedAt: z.number().nullable(),
});

// The same title on another provider where its episodes are complete —
// offered when this provider only has part of the drama (RapidTV: only
// Episode 1; iDrama: Episode 1, the rest locked at the provider).
const alternateProvider = z.object({
  provider: z.string(),
  name: z.string(),
  dramaId: z.string(),
  title: z.string(),
  cover: z.string().nullable(),
  episodes: z.number().nullable(),
});

type DramaItem = z.infer<typeof dramaItem>;
type ListPayload = z.infer<typeof listPayload>;
type CategoriesPayload = z.infer<typeof categoriesPayload>;
type HomePayload = z.infer<typeof homePayload>;
type BrowsePayload = z.infer<typeof browsePayload>;
type SearchAllPayload = z.infer<typeof searchAllPayload>;
type ThemedPayload = z.infer<typeof themedPayload>;
type RecommendationsPayload = z.infer<typeof recommendationsPayload>;
type AlternateProvider = z.infer<typeof alternateProvider>;

// ---------------------------------------------------------------------------
// DramaBuzz provider directory (from /api/status)
// ---------------------------------------------------------------------------

type ProviderInfo = {
  slug: string;
  name: string;
  status: string; // "active" | "maintenance" | "coming" | … (from DramaBuzz)
  host: string | null; // origin of the platform's API/docs URL, when listed
};

let directoryCache: { at: number; providers: ProviderInfo[] } | null = null;
const DIRECTORY_TTL_MS = 15 * 60 * 1000;

async function getApiKey(ctx: Ctx): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, "dracin_api_key"))
    .limit(1);
  // Strip all whitespace: a key pasted with stray spaces or line breaks
  // would otherwise be rejected by DramaBuzz as an invalid format.
  const value = rows[0]?.value.replace(/\s+/g, "");
  return value ? value : null;
}

// Customer-facing copy: the API key is managed only on the admin page
// (#admin, token-protected), so this message never mentions settings.
const NOT_CONNECTED_MESSAGE =
  "Katalog drama belum tersedia saat ini. Coba lagi sebentar lagi.";

type ApiResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      kind: "not_connected" | "api_error";
      message: string;
      timeout?: boolean;
    };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function firstString(
  rec: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === "string" && v !== "") return v;
    if (typeof v === "number") return String(v);
  }
  return null;
}

// Fetches the live provider directory from DramaBuzz /api/status (cached for
// 15 minutes per server process). Every platform DramaBuzz lists is
// returned — active, maintenance, and coming alike. When a live refresh
// fails but an earlier directory exists, the old copy is returned with
// stale=true instead of an error, so the provider picker keeps working
// while DramaBuzz is slow. `fresh: true` (the connection test) skips both
// the TTL read and the stale fallback so it reports the key's real state.
async function fetchDirectory(
  ctx: Ctx,
  opts: { fresh?: boolean } = {},
): Promise<
  | { ok: true; providers: ProviderInfo[]; stale: boolean }
  | { ok: false; kind: "not_connected" | "api_error"; message: string }
> {
  if (
    !opts.fresh &&
    directoryCache &&
    Date.now() - directoryCache.at < DIRECTORY_TTL_MS
  ) {
    return { ok: true, providers: directoryCache.providers, stale: false };
  }
  const staleFallback = (): {
    ok: true;
    providers: ProviderInfo[];
    stale: boolean;
  } | null =>
    !opts.fresh && directoryCache
      ? { ok: true, providers: directoryCache.providers, stale: true }
      : null;
  const apiKey = await getApiKey(ctx);
  if (!apiKey) {
    return { ok: false, kind: "not_connected", message: NOT_CONNECTED_MESSAGE };
  }
  let res: Response | null = null;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
    try {
      const attemptRes = await fetch(
        `${STATUS_BASE}/api/status?key=${encodeURIComponent(apiKey)}`,
        {
          headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        },
      );
      if (attemptRes.status >= 500 && attempt === 0) {
        await attemptRes.text().catch(() => "");
        continue;
      }
      res = attemptRes;
    } catch {
      // fall through to the retry / stale fallback below
    }
  }
  if (!res) {
    const stale = staleFallback();
    if (stale) return stale;
    return {
      ok: false,
      kind: "api_error",
      message:
        "Tidak bisa menghubungi server DramaBuzz untuk memuat daftar provider.",
    };
  }
  let data: unknown;
  try {
    data = JSON.parse(await res.text());
  } catch {
    const stale = staleFallback();
    if (stale) return stale;
    return {
      ok: false,
      kind: "api_error",
      message: `DramaBuzz membalas HTTP ${res.status} dengan format yang tidak dikenali.`,
    };
  }
  const rec = asRecord(data);
  if (!res.ok || !rec || rec.success !== true) {
    return {
      ok: false,
      kind: "api_error",
      message: "Katalog drama belum tersedia saat ini. Coba lagi sebentar lagi.",
    };
  }
  const platforms = Array.isArray(rec.platforms) ? rec.platforms : [];
  const providers: ProviderInfo[] = [];
  for (const raw of platforms) {
    const p = asRecord(raw);
    if (!p || p.id == null) continue;
    const slug = String(p.id).toLowerCase();
    let host: string | null = null;
    if (typeof p.api === "string" && p.api.startsWith("http")) {
      try {
        host = new URL(p.api).origin;
      } catch {
        host = null;
      }
    }
    providers.push({
      slug,
      name: p.name != null ? String(p.name) : slug,
      status: p.status != null ? String(p.status) : "unknown",
      host,
    });
  }
  directoryCache = { at: Date.now(), providers };
  return { ok: true, providers, stale: false };
}

// Resolves one provider slug to its directory info. Unknown slugs (or a
// failed directory fetch) fall back to the {slug}.goodbos.online host so the
// uniform pattern is still attempted.
async function resolveProvider(
  ctx: Ctx,
  slug: string,
): Promise<ProviderInfo> {
  const dir = await fetchDirectory(ctx);
  if (dir.ok) {
    const found = dir.providers.find((p) => p.slug === slug);
    if (found) return found;
  }
  return {
    slug,
    name: slug,
    status: "active",
    host: `https://${slug}.goodbos.online`,
  };
}

// ---------------------------------------------------------------------------
// Provider capability tiers for the picker ordering
// ---------------------------------------------------------------------------
//
// The picker lists providers in capability order so customers see the
// playable ones first: playable → catalog-only → broken → maintenance /
// coming. The tiers come from the builder's live end-to-end verification of
// every provider (catalog + detail + episodes + episode-1 playback, probed
// 2026-12-06; full matrix in DATA-PLAN.md). The DramaBuzz directory status
// still wins for maintenance/coming — those providers are never called.
//
// - catalog-only: (none today — the tier stays for future providers
//   whose catalog works but which serve no playable video at all.)
// - broken (active at DramaBuzz, but unusable today): Velolo (every
//   documented endpoint answers empty/null), TopDrama (server times
//   out), ZebraShort / Saros / My Muse (the DramaBuzz key itself is
//   rejected — each needs its own separately issued token).
// GoodShort and RapidTV left the broken/catalog tiers on 2026-12-06:
// GoodShort plays through /batchload (its /chapters tokens are still
// expired, but the batchload filePath playlists carry no token), and
// RapidTV's catalog records carry one direct MP4 per title (fbeer) —
// playable, presented honestly as the title's video since RapidTV
// provides no per-episode mapping for it.
// Every other active provider was verified playable end-to-end.
type ProviderCapability = "playable" | "catalog" | "broken" | "maintenance" | "coming";

const CATALOG_ONLY_PROVIDERS = new Set<string>([]);
const BROKEN_PROVIDERS = new Set<string>([
  "velolo",
  "topdrama",
  "zebrashort",
  "saros",
  "muse",
]);

// ---------------------------------------------------------------------------
// Total catalog titles per provider — verified live 2026-12-06
// ---------------------------------------------------------------------------
//
// Every number below comes from the provider's own catalog data, never
// guessed: either the provider's own reported totalCount envelope, or a
// full browseCatalog walk (every page until hasMore=false, or until 6+
// consecutive dry pages / 150+ extra pages added no new title), deduped
// by drama id. Full method + per-provider evidence lives in
// workspace/research_notes/drama-providers-probe-2026-12-06/
// provider-total-counts-2026-12-06.md and DATA-PLAN.md.
//
// - envelope: CubeTV 330, FlexTV 669, GoodShort 300, ReelBuzz 516,
//   StardustTV 281 (provider-reported totalCount).
// - one-shot catalog (whole catalog in one response): ShortMax 104,
//   DramaWave 60, StoryReel 191, VibeShort 191, MoboReels 100. StoryReel
//   and VibeShort share one backend but each serves its own 191-title
//   catalog — 191 is per provider, not combined.
// - union of the provider's lists: StarShort 26 (trending + hot +
//   latest + recommended).
// - walk to hasMore=false: DramaBox 1732 (p123), FlickReels 1663
//   (p142), Vigloo 586 (p30), HappyShort 513 (p26), FlareFlow 634
//   (p43), FunDrama 237 (p12) = MicroDrama 237 (p12) = DotDrama 237
//   (p14, same shared catalog), DramaBite 136 (p15), Melolo 160 (p9),
//   ShortsWave 90 (p4), RaptDrama 40 (p3) = SerialPlus 40 (p3),
//   RapidTV 239 (p14).
// - walk until the feed stopped yielding new titles: NetShort 3567
//   (no new title after p251 across 400 pages), Reelife 392 (no new
//   title after p54 across 150 pages).
// - rotation: FreeReels exposes only a small rotating window — ~25
//   unique titles across 15 pages (approx: true).
// - PineDrama 2412: the persistent category walk completed live
//   (totalCount=2412, hasMore=false).
// Providers NOT listed here have no determinable total (broken: the
// provider answers empty / times out / rejects the key; maintenance /
// coming: never called) and report totalCount null — the client shows
// the honest "total tidak dilaporkan provider" label for them.
type ProviderTotal = { total: number; approx: boolean };
const PROVIDER_TOTAL_TITLES: Record<string, ProviderTotal> = {
  cubetv: { total: 330, approx: false },
  dotdrama: { total: 237, approx: false },
  dramabite: { total: 136, approx: false },
  dramabox: { total: 1732, approx: false },
  dramawave: { total: 60, approx: false },
  flareflow: { total: 634, approx: false },
  flextv: { total: 669, approx: false },
  flickreels: { total: 1663, approx: false },
  freereels: { total: 25, approx: true },
  fundrama: { total: 237, approx: false },
  goodshort: { total: 300, approx: false },
  happyshort: { total: 513, approx: false },
  melolo: { total: 160, approx: false },
  microdrama: { total: 237, approx: false },
  moboreels: { total: 100, approx: false },
  netshort: { total: 3567, approx: false },
  pinedrama: { total: 2412, approx: false },
  rapidtv: { total: 239, approx: false },
  raptdrama: { total: 40, approx: false },
  reelbuzz: { total: 516, approx: false },
  reelife: { total: 392, approx: false },
  reelshort: { total: 356, approx: false },
  serialplus: { total: 40, approx: false },
  shortmax: { total: 104, approx: false },
  shortswave: { total: 90, approx: false },
  stardusttv: { total: 281, approx: false },
  starshort: { total: 26, approx: false },
  storyreel: { total: 191, approx: false },
  vibeshort: { total: 191, approx: false },
  vigloo: { total: 586, approx: false },
};

const CAPABILITY_ORDER: Record<ProviderCapability, number> = {
  playable: 0,
  catalog: 1,
  broken: 2,
  maintenance: 3,
  coming: 4,
};

function providerCapability(info: ProviderInfo): ProviderCapability {
  // iDrama exception: the DramaBuzz directory still labels it
  // "maintenance", but that label is stale — verified live 2026-12-06
  // its host serves the full catalog and a playable episode 1 with the
  // DramaBuzz key (see the iDrama adapter notes below). It is tiered
  // playable like the other verified providers.
  if (info.slug === "idrama") return "playable";
  if (info.status === "coming") return "coming";
  if (info.status !== "active" && info.status !== "unknown") {
    return "maintenance";
  }
  if (CATALOG_ONLY_PROVIDERS.has(info.slug)) return "catalog";
  if (BROKEN_PROVIDERS.has(info.slug)) return "broken";
  return "playable";
}

// Providers DramaBuzz does not mark active are not called at all; the
// catalog actions surface this honest, provider-scoped message instead.
function inactiveMessage(info: ProviderInfo): string | null {
  // iDrama exception (see providerCapability): its directory status is
  // stale, so it is NOT gated off — the bespoke adapter below serves it.
  if (info.slug === "idrama") return null;
  if (info.status === "active" || info.status === "unknown") return null;
  if (info.status === "coming") {
    return `Provider ${info.name} belum diluncurkan di DramaBuzz (status: segera hadir), jadi katalognya belum bisa dibuka.`;
  }
  return `Provider ${info.name} sedang ${info.status} di DramaBuzz, jadi katalognya sementara tidak bisa dibuka. Coba provider lain yang aktif.`;
}

// ---------------------------------------------------------------------------
// Provider HTTP + response normalization
// ---------------------------------------------------------------------------

type AuthStyle = "xtoken" | "code" | "both" | "keyparam" | "bearer";

type BuzzFetchOptions = {
  timeoutMs?: number;
  maxRetries?: number;
  // Fan-out mode (searchAllProviders): skip the multi-step lang/param
  // fallbacks so one slow provider cannot multiply the total wait.
  fast?: boolean;
};

const DEFAULT_TIMEOUT_MS = 20000;

// Fetches JSON from a provider host. The same DramaBuzz key is applied in
// the provider's auth style: `x-token` header, `code` query param, or both.
// Timeouts, network errors, and HTTP 5xx/429 are retried automatically with
// backoff (20s per attempt by default, 1 retry — a bounded ~41s worst case
// per call, so parallel catalog calls stay well inside the action time
// limit); deterministic failures (4xx, an explicit provider error body)
// return immediately so a bad provider fails fast and only affects its own
// views.
async function buzzFetch(
  ctx: Ctx,
  base: string,
  path: string,
  auth: AuthStyle,
  opts: BuzzFetchOptions = {},
): Promise<ApiResult> {
  const apiKey = await getApiKey(ctx);
  if (!apiKey) {
    return { ok: false, kind: "not_connected", message: NOT_CONNECTED_MESSAGE };
  }
  const sep = path.includes("?") ? "&" : "?";
  const url =
    auth === "xtoken" || auth === "bearer"
      ? `${base}${path}`
      : auth === "keyparam"
        ? `${base}${path}${sep}key=${encodeURIComponent(apiKey)}`
        : `${base}${path}${sep}code=${encodeURIComponent(apiKey)}`;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? 1;
  let lastTimeout = false;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, attempt === 1 ? 800 : 2000),
      );
    }
    let res: Response;
    try {
      res = await fetch(url, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "application/json",
          ...(auth === "bearer"
            ? { Authorization: `Bearer ${apiKey}` }
            : auth !== "code" && auth !== "keyparam"
              ? { "x-token": apiKey }
              : {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      lastTimeout =
        e instanceof Error &&
        (e.name === "TimeoutError" || e.name === "AbortError");
      if (attempt < maxRetries) continue;
      return {
        ok: false,
        kind: "api_error",
        message: lastTimeout
          ? "Server provider tidak merespons (timeout) setelah beberapa kali percobaan. Coba lagi sebentar, atau pilih provider lain."
          : "Tidak bisa menghubungi server provider DramaBuzz. Periksa koneksi lalu coba lagi.",
        timeout: lastTimeout,
      };
    }
    if ((res.status >= 500 || res.status === 429) && attempt < maxRetries) {
      // Drain the body so the connection can be released, then retry.
      await res.text().catch(() => "");
      continue;
    }
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return {
        ok: false,
        kind: "api_error",
        message:
          text.trim() === "404 page not found" || res.status === 404
            ? `Provider membalas HTTP 404 — endpoint katalog tidak ditemukan di server provider ini.`
            : `Provider membalas HTTP ${res.status} dengan format yang tidak dikenali.`,
      };
    }
    const rec = asRecord(data);
    // FlexTV-style error envelope: {code: -1, msg: "…"} with no data payload.
    // A record that carries content fields is NOT an envelope even when its
    // `code` field is a non-zero number — StoryReel/VibeShort detail records
    // use `code` as the drama's canonical id.
    if (
      rec &&
      typeof rec.code === "number" &&
      rec.code !== 0 &&
      rec.code !== 200 &&
      rec.data == null &&
      rec.id == null &&
      rec.name == null &&
      rec.title == null &&
      rec.bookId == null &&
      typeof rec.error !== "string"
    ) {
      const msg =
        typeof rec.msg === "string"
          ? rec.msg
          : typeof rec.message === "string"
            ? rec.message
            : `Provider membalas kode ${rec.code}.`;
      return { ok: false, kind: "api_error", message: msg };
    }
    if (!res.ok || (rec && typeof rec.error === "string")) {
      const msg =
        rec && typeof rec.error === "string"
          ? rec.error
          : rec && typeof rec.message === "string"
            ? rec.message
            : `Provider membalas HTTP ${res.status}.`;
      // ZebraShort, Saros and My Muse gate their APIs behind their own
      // separately issued token: the DramaBuzz key is rejected there
      // (HTTP 401 / "Invalid or expired token"). Name that plainly
      // instead of surfacing the raw rejection.
      const tokenGated =
        /^(zebrashort|sarostv|muse)\./.test(new URL(base).hostname) &&
        (res.status === 401 || /invalid or expired token/i.test(msg));
      return {
        ok: false,
        kind: "api_error",
        message: tokenGated
          ? "Kunci akses DramaBuzz ditolak oleh provider ini — provider ini memakai kunci aksesnya sendiri di luar DramaBuzz, jadi katalognya belum bisa dibuka dari situs ini."
          : msg,
      };
    }
    return { ok: true, data };
  }
  return {
    ok: false,
    kind: "api_error",
    message:
      "Tidak bisa menghubungi server provider DramaBuzz. Periksa koneksi lalu coba lagi.",
    timeout: lastTimeout,
  };
}

// Collects item records out of the many response envelopes the DramaBuzz
// platforms use: plain arrays, {data}, {results}, {list}, {records}
// (GoodShort home sections are flattened), {searchResult.records},
// NetShort contentInfos / searchCodeSearchResult, episode lists, …
function deepItems(value: unknown, depth = 0): unknown[] {
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const el of value) {
      const rec = asRecord(el);
      if (
        rec &&
        Array.isArray(rec.items) &&
        rec.bookId == null &&
        rec.id == null &&
        rec.playlet_id == null &&
        rec.shortPlayId == null
      ) {
        out.push(...rec.items); // a section record — flatten its items
      } else {
        out.push(el);
      }
    }
    return out;
  }
  const rec = asRecord(value);
  if (!rec || depth > 4) return [];
  for (const key of [
    "data",
    "results",
    "items",
    "list",
    "records",
    "dramas",
    "episodes",
    "collections",
    "rows",
    "videos",
    "chapterList",
    "seriesList",
    "episodeList",
    "episode_list",
    "searchResult",
    "contentInfos",
    "searchCodeSearchResult",
    "shortPlayEpisodeList",
    "books",
    "popular",
  ]) {
    if (rec[key] != null) {
      const found = deepItems(rec[key], depth + 1);
      if (found.length > 0) return found;
    }
  }
  // Generic fallback: some providers (FunDrama/DotDrama/RapidTV) wrap
  // their payloads in obfuscated envelope keys (e.g. {dgiv:{lint:[…]}}).
  // Descend into any object/array value looking for a list of records.
  // Arrays of records win over nested records: FreeReels' info record
  // carries a single `episode` object (whose subtitle_list would
  // otherwise be mistaken for the item list) BEFORE its episode_list.
  for (const v of Object.values(rec)) {
    if (Array.isArray(v)) {
      if (v.length > 0 && v.some((el) => asRecord(el) != null)) return v;
    }
  }
  for (const v of Object.values(rec)) {
    if (asRecord(v)) {
      const found = deepItems(v, depth + 1);
      if (found.length > 0) return found;
    }
  }
  return [];
}

function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, "").trim();
}

function tagsToGenre(tags: unknown): string | null {
  if (typeof tags === "string") {
    // Some providers serialize their tag list into a string
    // ("['Action', 'Modern']"); strip the list syntax for display.
    const clean = stripTags(tags)
      .replace(/^\[/, "")
      .replace(/\]$/, "")
      .split(",")
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
      .filter(Boolean)
      .join(", ");
    return clean !== "" ? clean : null;
  }
  if (!Array.isArray(tags) || tags.length === 0) return null;
  const names = tags
    .map((t) => {
      if (typeof t === "string") return t;
      const rec = asRecord(t);
      return rec?.tagName != null
        ? String(rec.tagName)
        : rec?.tagEnName != null
          ? String(rec.tagEnName)
          : rec?.labelName != null
            ? String(rec.labelName)
            : // iDrama tags are {id, tag_local} records.
              rec?.tag_local != null
              ? String(rec.tag_local)
              : rec?.name != null
                ? String(rec.name)
                : null;
    })
    .filter((n): n is string => n != null && n !== "");
  return names.length > 0 ? names.join(", ") : null;
}

function itemTagNames(rec: Record<string, unknown>): string[] {
  const names: string[] = [];
  for (const key of [
    "tags",
    "series_tag",
    "labelArray",
    "labelNames",
    "tagInfo",
    "content_tags",
    "types",
    "genres",
    "labelResponseList",
    // iDrama carries its tags in category_tag / content_tag.
    "category_tag",
    "content_tag",
  ]) {
    const v = rec[key];
    if (typeof v === "string") {
      names.push(
        ...v
          .replace(/^\[/, "")
          .replace(/\]$/, "")
          .split(",")
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
          .filter(Boolean),
      );
    } else if (Array.isArray(v)) {
      for (const t of v) {
        if (typeof t === "string") names.push(t);
        const trec = asRecord(t);
        if (trec?.tagName != null) names.push(String(trec.tagName));
        if (trec?.tagEnName != null) names.push(String(trec.tagEnName));
        if (trec?.labelName != null) names.push(String(trec.labelName));
        if (trec?.tag_local != null) names.push(String(trec.tag_local));
        if (trec?.name != null) names.push(String(trec.name));
      }
    }
  }
  return names;
}

// Tolerant item mapper covering the field spellings seen across the
// DramaBuzz platforms (DramaBox book shape, ShortMax v1 shape, GoodShort
// book shape, NetShort shortPlay shape, DramaWave playlet shape, …).
// FunDrama/DotDrama/RapidTV obfuscate their field names with a stable
// per-provider scramble (verified identical across calls); their real
// fields are mapped too: id = dshame/dcup/dbunch, title = nsin/nseri/
// nfreed, cover = ptear/pday/puse, episodes = eshe/ewood/ecur.
function anyItemToDrama(raw: unknown, provider: string): DramaItem | null {
  let rec = asRecord(raw);
  if (!rec) return null;
  // FreeReels list items wrap the book record in a `series` object.
  const series = asRecord(rec.series);
  if (series) rec = series;
  // StoryReel/VibeShort: the id every endpoint accepts is the item's
  // `code`, not its numeric `id`.
  const preferCode = provider === "storyreel" || provider === "vibeshort";
  const id = preferCode
    ? (firstString(rec, ["code"]) ??
      firstString(rec, ["bookId", "collection_id", "id"]))
    : firstString(rec, [
        "bookId",
        "collection_id",
        "id",
        "playlet_id",
        "shortPlayId",
        "dramaId",
        "series_id",
        "drama_id",
        "seriesId",
        "contentId",
        "videoid",
        "cid",
        "vid",
        "key",
        "dshame",
        "dcup",
        "dbunch",
      ]);
  const title = firstString(rec, [
    "bookName",
    // HappyShort list records sometimes carry the language ("English") in
    // `name`; the real title is in `video_name`.
    ...(provider === "happyshort" ? ["video_name"] : []),
    "name",
    "title",
    "shortPlayName",
    // iDrama's title field.
    "short_play_name",
    "series_name",
    "seriesName",
    "videoName",
    "contentName",
    "nsin",
    "nseri",
    "nfreed",
  ]);
  if (id == null || title == null) return null;
  return {
    id,
    provider,
    title: stripTags(title),
    cover: firstString(rec, [
      "coverWap",
      "cover",
      "shortPlayCover",
      "poster",
      "image",
      "thumbnail",
      "pic",
      "cover_url",
      "coverUrl",
      "thumbnailUrl",
      "contentCoverUrl",
      "picUrl",
      "big_cover",
      "ptear",
      "pday",
      "puse",
    ]),
    rating: toNumber(rec.rating) ?? toNumber(rec.score),
    episodes:
      toNumber(rec.chapterCount) ??
      toNumber(rec.chapters) ??
      toNumber(rec.episodes) ??
      toNumber(rec.episode_count) ??
      toNumber(rec.totalEpisode) ??
      toNumber(rec.episodeCount) ??
      toNumber(rec.total_episodes) ??
      toNumber(rec.total_episode) ??
      toNumber(rec.totalEpisodeNum) ??
      toNumber(rec.totalEps) ??
      toNumber(rec.episode_num) ??
      toNumber(rec.episode_total) ??
      toNumber(rec.chapterNum) ??
      toNumber(rec.chapterNumber) ??
      // iDrama's episode-count field.
      toNumber(rec.current_count) ??
      toNumber(rec.upload_num) ??
      toNumber(rec.eshe) ??
      toNumber(rec.ewood) ??
      toNumber(rec.ecur),
    genre: (() => {
      const g =
        tagsToGenre(rec.tags) ??
        tagsToGenre(rec.series_tag) ??
        tagsToGenre(rec.labelArray) ??
        tagsToGenre(rec.tagInfo) ??
        tagsToGenre(rec.content_tags) ??
        tagsToGenre(rec.types) ??
        tagsToGenre(rec.genres) ??
        tagsToGenre(rec.labelResponseList) ??
        // iDrama: genre comes from its category_tag / content_tag lists.
        tagsToGenre(rec.category_tag) ??
        tagsToGenre(rec.content_tag) ??
        (typeof rec.labelNames === "string" ? rec.labelNames : null) ??
        (typeof rec.genre === "string" ? rec.genre : null) ??
        (typeof rec.category === "string" ? rec.category : null);
      return g ? stripTags(g) : null;
    })(),
    language: null,
  };
}

function toDramaList(raw: unknown, provider: string): DramaItem[] {
  const seen = new Set<string>();
  const out: DramaItem[] = [];
  for (const item of deepItems(raw)) {
    const drama = anyItemToDrama(item, provider);
    if (drama && !seen.has(drama.id)) {
      seen.add(drama.id);
      out.push(drama);
    }
  }
  return out;
}

// Extracts a playable stream URL (+ quality labels) from one episode
// record, across the field spellings the platforms use. Melolo's
// qualityList entries also carry the CENC content key for their file
// ({label, url, key, kid}) — the key belonging to the chosen URL is
// returned as contentKey so prepareMediaFile can decrypt the file
// server-side; every other provider leaves it null.
function extractStream(rec: Record<string, unknown>): {
  url: string | null;
  qualities: string[];
  contentKey: string | null;
} {
  const qualities: string[] = [];
  const directKeys: [string, string][] = [
    ["videoUrl540", "540"],
    ["videoUrl720", "720"],
    ["videoUrl1080", "1080"],
    ["540p_mp4", "540"],
    ["720p_mp4", "720"],
    ["1080p_mp4", "1080"],
  ];
  for (const [key, label] of directKeys) {
    if (typeof rec[key] === "string") qualities.push(label);
  }
  const pick = (keys: string[]): string | null => {
    for (const key of keys) {
      if (typeof rec[key] === "string" && rec[key] !== "") {
        return rec[key] as string;
      }
    }
    return null;
  };
  // Melolo's qualityList labels are worth collecting even when the
  // record's own videoUrl wins the URL pick below.
  if (Array.isArray(rec.qualityList)) {
    for (const e of rec.qualityList) {
      const entry = asRecord(e);
      if (entry && typeof entry.label === "string") {
        qualities.push(entry.label.replace("p", ""));
      }
    }
  }
  let url = pick([
    "best_url",
    "videoUrl720",
    "videoUrl",
    "videoUrl1080",
    "videoUrl540",
    "720p_mp4",
    "1080p_mp4",
    "540p_mp4",
    "cdn",
    "m3u8_path",
    "url",
    "playUrl",
    "streamUrl",
    "video_hd",
    "video_url",
    "mediaUrl",
    "m3u8",
    "hls_url",
    "external_audio_h264_m3u8",
    "playURL",
    "proxyURL",
    "cdn_url",
  ]);
  if (!url && Array.isArray(rec.qualityList)) {
    // Melolo /api/video shape: qualityList: [{label: "720p", url}, …]
    const entries = rec.qualityList
      .map((e) => asRecord(e))
      .filter((e): e is Record<string, unknown> => e != null);
    for (const e of entries) {
      if (typeof e.label === "string") {
        qualities.push(e.label.replace("p", ""));
      }
    }
    const preferred =
      entries.find((e) => e.label === "720p") ?? entries[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && asRecord(rec.qualities)) {
    // FlareFlow episode shape: qualities: {"720p": url, "480p": url, …}
    const qmap = asRecord(rec.qualities);
    if (qmap) {
      for (const k of Object.keys(qmap)) qualities.push(k.replace("p", ""));
      const preferred =
        typeof qmap["720p"] === "string"
          ? (qmap["720p"] as string)
          : Object.values(qmap).find((v) => typeof v === "string");
      if (typeof preferred === "string") url = preferred;
    }
  }
  if (!url && Array.isArray(rec.videos)) {
    // FunDrama episodes / MicroDrama play shape:
    // videos: [{quality: "540P", url}, …]. GoodShort's /batchload uses
    // the same array with a different spelling:
    // videos: [{type: "720p", filePath}, …], where filePath is an HLS
    // playlist URL on GoodShort's own host.
    const entries = rec.videos
      .map((e) => asRecord(e))
      .filter((e): e is Record<string, unknown> => e != null);
    const labelOf = (e: Record<string, unknown>): string | null =>
      typeof e.quality === "string"
        ? e.quality
        : typeof e.type === "string"
          ? e.type
          : null;
    const urlOf = (e: Record<string, unknown>): string | null =>
      typeof e.url === "string" && e.url !== ""
        ? e.url
        : typeof e.filePath === "string" && e.filePath !== ""
          ? e.filePath
          : null;
    for (const e of entries) {
      const label = labelOf(e);
      if (label) qualities.push(label.replace(/p$/i, ""));
    }
    const byLabel = (want: string) =>
      entries.find((e) => {
        const label = labelOf(e);
        return (
          label != null &&
          label.replace(/p$/i, "") === want &&
          urlOf(e) != null
        );
      });
    const preferred =
      byLabel("720") ??
      byLabel("540") ??
      byLabel("1080") ??
      entries.find((e) => urlOf(e) != null);
    if (preferred) url = urlOf(preferred);
  }
  if (!url && Array.isArray(rec.standbyUrls)) {
    // Reelife play shape: standbyUrls: [mp4, …]
    const first = rec.standbyUrls.find((v) => typeof v === "string");
    if (typeof first === "string") url = first;
  }
  if (!url && Array.isArray(rec.videoUrls)) {
    // CubeTV episode shape (current): videoUrls: [{quality, url}, …]
    const entries = rec.videoUrls
      .map((e) => asRecord(e))
      .filter((e): e is Record<string, unknown> => e != null);
    for (const e of entries) {
      if (typeof e.quality === "string") qualities.push(e.quality);
    }
    const preferred =
      entries.find((e) => e.quality === "hd") ??
      entries.find((e) => e.quality === "720p") ??
      entries[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && typeof rec.videoUrls === "string") {
    // CubeTV episode shape: videoUrls is a serialized list,
    // "[{'quality': 'sd', 'url': 'https://…'}, …]"
    const pairs = [...rec.videoUrls.matchAll(/'quality':\s*'([^']+)'[^}]*?'url':\s*'([^']+)'/g)];
    for (const m of pairs) {
      if (m[1]) qualities.push(m[1]);
    }
    const hd = pairs.find((m) => m[1] === "hd");
    const chosen = hd ?? pairs[0];
    if (chosen?.[2]) url = chosen[2];
  }
  if (!url) {
    const video = asRecord(rec.video);
    if (video) {
      for (const key of ["video_480", "video_720", "video_1080"]) {
        if (typeof video[key] === "string") {
          qualities.push(key.replace("video_", ""));
        }
      }
      url =
        typeof video.video_720 === "string"
          ? video.video_720
          : typeof video.video_1080 === "string"
            ? video.video_1080
            : typeof video.video_480 === "string"
              ? video.video_480
              : null;
    }
  }
  if (!url && Array.isArray(rec.streams)) {
    // ReelShort episode shape: streams: [{quality: "720p", url}, …]
    const streams = rec.streams
      .map((s) => asRecord(s))
      .filter((s): s is Record<string, unknown> => s != null);
    for (const s of streams) {
      if (typeof s.quality === "string") {
        qualities.push(s.quality.replace("p", ""));
      }
    }
    const preferred =
      streams.find((s) => s.quality === "720p") ?? streams[0];
    if (preferred && typeof preferred.url === "string") {
      url = preferred.url;
    }
  }
  if (!url && Array.isArray(rec.multiVideos)) {
    const videos = rec.multiVideos
      .map((v) => asRecord(v))
      .filter((v): v is Record<string, unknown> => v != null);
    const preferred =
      videos.find((v) => v.type === "720p") ?? videos[0];
    if (preferred && typeof preferred.filePath === "string") {
      url = preferred.filePath;
      for (const v of videos) {
        if (typeof v.type === "string") {
          qualities.push(v.type.replace("p", ""));
        }
      }
    }
  }
  // The CENC content key for the chosen file, when the record's
  // qualityList carries one (Melolo): prefer the entry whose URL is the
  // chosen stream URL; otherwise the first entry that has a key.
  let contentKey: string | null = null;
  if (Array.isArray(rec.qualityList)) {
    const entries = rec.qualityList
      .map((e) => asRecord(e))
      .filter((e): e is Record<string, unknown> => e != null);
    const withKey = entries.filter(
      (e) => typeof e.key === "string" && /^[0-9a-fA-F]{32}$/.test(e.key),
    );
    const match =
      withKey.find((e) => url !== null && e.url === url) ?? withKey[0];
    if (match && typeof match.key === "string") {
      contentKey = match.key.toLowerCase();
    }
  }
  return { url, qualities, contentKey };
}

type EpisodeRow = {
  number: number;
  title: string | null;
  thumbnail: string | null;
  duration: string | null;
  locked: boolean;
  raw: Record<string, unknown>;
};

// Normalizes an episode-list payload across platform shapes.
function parseEpisodes(raw: unknown): EpisodeRow[] {
  const recs = deepItems(raw)
    .map((item) => asRecord(item))
    .filter((r): r is Record<string, unknown> => r != null);
  // `index`/`chapterIndex` is 0-based on some platforms (DramaBox,
  // Reelife) and 1-based on others (FreeReels): when no row starts at 0,
  // the values are already episode numbers.
  const indexValues = recs
    .map((r) => toNumber(r.chapterIndex) ?? toNumber(r.index))
    .filter((n): n is number => n != null);
  const indexIsOneBased =
    indexValues.length === recs.length &&
    indexValues.length > 0 &&
    !indexValues.includes(0);
  return recs
    .map((rec, idx) => {
      const zeroBased =
        toNumber(rec.chapterIndex) ?? toNumber(rec.index);
      const number =
        (zeroBased != null
          ? indexIsOneBased
            ? zeroBased
            : zeroBased + 1
          : null) ??
        toNumber(rec.episode) ??
        toNumber(rec.episodeNo) ??
        toNumber(rec.episodeNumber) ??
        toNumber(rec.chapter_index) ??
        toNumber(rec.serial_number) ??
        toNumber(rec.number) ??
        toNumber(rec.no) ??
        toNumber(rec.seqNo) ??
        toNumber(rec.episNum) ??
        toNumber(rec.order) ??
        toNumber(rec.idx) ??
        idx + 1;
      const seconds =
        toNumber(rec.duration) ??
        toNumber(rec.playTime) ??
        toNumber(rec.duration_sec);
      return {
        number,
        title: firstString(rec, ["chapterName", "name", "title"]),
        thumbnail: firstString(rec, [
          "image",
          "cover",
          "episodeCover",
          "thumbnail",
          "first_frame",
          "coverUrl",
        ]),
        duration:
          seconds != null && seconds > 0
            ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
            : null,
        locked:
          rec.isLocked === true ||
          rec.isLock === true ||
          rec.is_locked === 1 ||
          rec.charged === true ||
          rec.unlocked === false ||
          toNumber(rec.isCharge) === 1,
        raw: rec,
      };
    })
    .filter((e): e is EpisodeRow => e != null)
    .sort((a, b) => a.number - b.number);
}

// Unwraps a failed ApiResult into a catalog response error pair.
function errOf(result: ApiResult): {
  kind: "not_connected" | "api_error";
  message: string;
} {
  if (result.ok) return { kind: "api_error", message: "Terjadi kesalahan." };
  return { kind: result.kind, message: result.message };
}

// ---------------------------------------------------------------------------
// Adapter families
// ---------------------------------------------------------------------------

type Family =
  | "uniform"
  | "shortmax"
  | "goodshort"
  | "netshort"
  | "dramawave"
  | "reelshort"
  | "flextv"
  | "pinedrama"
  | "melolo"
  | "starshort"
  | "freereels"
  | "fundrama"
  | "microdrama"
  | "dotdrama"
  | "rapidtv"
  | "dramabite"
  | "cubetv"
  | "flareflow"
  | "serialplus"
  | "shortswave"
  | "reelife"
  | "topdrama"
  | "zebrashort"
  | "velolo"
  | "vigloo"
  | "flickreels"
  | "reelbuzz"
  | "happyshort"
  | "stardusttv"
  | "storyreel"
  | "moboreels"
  | "raptdrama"
  | "idrama";

// Providers with a bespoke adapter built from their own official docs
// (each host's api.html or root docs page). Everything not listed still
// goes through the uniform pattern. Muse and Saros reject the DramaBuzz
// key itself ("Invalid or expired token" for their own separately-issued
// x-token) in every auth form, so those two keep the uniform attempt —
// with the extra auth-form attempts and the provider-specific honest
// message in uniformFetch.
const BESPOKE_FAMILIES = new Set<string>([
  "shortmax",
  "goodshort",
  "netshort",
  "dramawave",
  "reelshort",
  "flextv",
  "pinedrama",
  "melolo",
  "starshort",
  "freereels",
  "fundrama",
  "microdrama",
  "dotdrama",
  "rapidtv",
  "dramabite",
  "cubetv",
  "flareflow",
  "serialplus",
  "shortswave",
  "reelife",
  "topdrama",
  "zebrashort",
  "velolo",
  "vigloo",
  "flickreels",
  "reelbuzz",
  "happyshort",
  "stardusttv",
  "storyreel",
  "vibeshort",
  "moboreels",
  "raptdrama",
  "idrama",
]);

function familyOf(slug: string): Family {
  if (slug === "vibeshort") return "storyreel";
  return BESPOKE_FAMILIES.has(slug) ? (slug as Family) : "uniform";
}

type Resolved = {
  info: ProviderInfo;
  base: string;
  family: Family;
  // VibeShort shares StoryReel's backend and catalog, but its own host's
  // detail/episode routes answer "fetch failed" — those calls go to the
  // StoryReel host instead (verified live with VibeShort catalog codes).
  altBase: string | null;
};

async function resolveAdapter(
  ctx: Ctx,
  slug: string,
): Promise<Resolved | { error: string }> {
  const clean = slug.toLowerCase();
  if (!/^[a-z0-9-]+$/.test(clean)) {
    return { error: `Slug provider "${slug}" tidak valid.` };
  }
  const info = await resolveProvider(ctx, clean);
  const inactive = inactiveMessage(info);
  if (inactive) return { error: inactive };
  let altBase: string | null = null;
  if (clean === "vibeshort") {
    const sibling = await resolveProvider(ctx, "storyreel");
    altBase = sibling.host ?? "https://storyreel.goodbos.online";
  }
  return {
    info,
    base: info.host ?? `https://${clean}.goodbos.online`,
    family: familyOf(clean),
    altBase,
  };
}

// Base for detail / episode-list / playback calls: identical to `base`
// except for VibeShort, whose own host cannot serve those routes.
function mediaBase(r: Resolved): string {
  return r.info.slug === "vibeshort" && r.altBase ? r.altBase : r.base;
}

// Uniform-pattern fetch (the pattern from the owner's brief, DramaBox's
// native layout): /api/{slug}/<endpoint>. Sends the key both ways and tries
// lang=id first, then lang=in when the first attempt fails fast.
async function uniformFetch(
  ctx: Ctx,
  r: Resolved,
  endpoint: string,
  params: Record<string, string>,
  opts: BuzzFetchOptions = {},
): Promise<ApiResult> {
  const slug = r.info.slug;
  const build = (lang: string) => {
    const qs = new URLSearchParams({ ...params, lang });
    return `/api/${slug}/${endpoint}?${qs.toString()}`;
  };
  const first = await buzzFetch(ctx, r.base, build("id"), "both", opts);
  if (first.ok || first.timeout) return first;
  if (
    (slug === "saros" || slug === "muse") &&
    !first.ok &&
    /invalid or expired token|kunci akses dramabuzz ditolak/i.test(first.message)
  ) {
    // Saros and My Muse sit behind their own token gate and reject the
    // DramaBuzz key in the standard forms. Try every remaining auth
    // form the DramaBuzz platforms document (x-token only, ?key= param,
    // Authorization: Bearer) before giving up; if all are rejected the
    // honest, provider-specific explanation below is what their pages
    // show instead of the raw token error.
    for (const auth of ["xtoken", "keyparam", "bearer"] as AuthStyle[]) {
      const alt = await buzzFetch(ctx, r.base, build("id"), auth, opts);
      if (alt.ok) return alt;
    }
    return {
      ok: false,
      kind: "api_error",
      message: `Kunci akses DramaBuzz ditolak oleh ${r.info.name} ("Invalid or expired token") di semua bentuk autentikasi. Provider ini memakai kunci aksesnya sendiri di luar DramaBuzz, jadi katalognya belum bisa dibuka dari situs ini.`,
    };
  }
  return buzzFetch(ctx, r.base, build("in"), "both", opts);
}

// Extracts catalog pagination metadata from the envelopes that carry it:
// DramaBox browse answers {items, pageNo, hasNext, total} (total is 0 and
// useless there; hasNext is real), FlexTV answers
// {data: {dramas, paging: {page, page_size, total}}} with a real total.
function pageMeta(raw: unknown): {
  total: number | null;
  hasMore: boolean | null;
} {
  const rec = asRecord(raw);
  if (!rec) return { total: null, hasMore: null };
  let total: number | null = null;
  let hasMore: boolean | null = null;
  if (typeof rec.hasNext === "boolean") hasMore = rec.hasNext;
  const topTotal = toNumber(rec.total);
  if (topTotal != null && topTotal > 0) total = topTotal;
  const dataRec = asRecord(rec.data);
  for (const container of [rec.paging, dataRec?.paging]) {
    const p = asRecord(container);
    if (!p) continue;
    const pt = toNumber(p.total);
    const pg = toNumber(p.page);
    const ps = toNumber(p.page_size) ?? toNumber(p.pageSize);
    if (pt != null && pt > 0) total = pt;
    if (pt != null && pg != null && ps != null && ps > 0) {
      hasMore = pg * ps < pt;
    }
  }
  return { total, hasMore };
}

// CubeTV's home payload is sectioned — {rows: [{moduleName, videos}]}) —
// and its search/detail payloads reuse the same video records. Flatten
// the rows into one deduped drama list, or keep them as titled sections.
function cubetvRowItems(raw: unknown, provider: string): DramaItem[] {
  const seen = new Set<string>();
  const out: DramaItem[] = [];
  for (const section of cubetvRowSections(raw, provider)) {
    for (const item of section.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        out.push(item);
      }
    }
  }
  return out;
}

function cubetvRowSections(
  raw: unknown,
  provider: string,
): { title: string; items: DramaItem[] }[] {
  const rec = asRecord(raw);
  const rows = rec && Array.isArray(rec.rows) ? rec.rows : [];
  const sections: { title: string; items: DramaItem[] }[] = [];
  for (const row of rows) {
    const r = asRecord(row);
    if (!r || !Array.isArray(r.videos)) continue;
    const items: DramaItem[] = [];
    for (const v of r.videos) {
      const item = anyItemToDrama(v, provider);
      if (item) items.push(item);
    }
    if (items.length > 0) {
      sections.push({
        title:
          typeof r.moduleName === "string" && r.moduleName !== ""
            ? r.moduleName
            : "Pilihan",
        items,
      });
    }
  }
  return sections;
}

// DramaBite's /home payload is module-based too:
// {module_list: [{module_name, video_list: […]}]}.
function dramabiteHomeSections(
  raw: unknown,
  provider: string,
): { title: string; items: DramaItem[] }[] {
  const rec = asRecord(raw);
  const modules =
    rec && Array.isArray(rec.module_list) ? rec.module_list : [];
  const sections: { title: string; items: DramaItem[] }[] = [];
  for (const mod of modules) {
    const m = asRecord(mod);
    if (!m || !Array.isArray(m.video_list)) continue;
    const items: DramaItem[] = [];
    for (const v of m.video_list) {
      const item = anyItemToDrama(v, provider);
      if (item) items.push(item);
    }
    if (items.length > 0) {
      sections.push({
        title:
          typeof m.module_name === "string" && m.module_name !== ""
            ? m.module_name
            : "Pilihan",
        items,
      });
    }
  }
  return sections;
}

// One provider's search endpoint, per adapter family. Shared by the
// single-provider searchDramas action and the all-provider fan-out.
async function fetchSearch(
  ctx: Ctx,
  r: Resolved,
  keyword: string,
  page: number,
  opts: BuzzFetchOptions = {},
): Promise<ApiResult> {
  const q = encodeURIComponent(keyword);
  switch (r.family) {
    case "shortmax":
      return buzzFetch(
        ctx,
        r.base,
        `/api/v1/search?lang=id&q=${q}&page=${page}`,
        "code",
        opts,
      );
    case "goodshort":
      return buzzFetch(
        ctx,
        r.base,
        `/search?lang=in&q=${q}&page=${page}&size=24`,
        "code",
        opts,
      );
    case "netshort":
      return buzzFetch(ctx, r.base, `/api/search?lang=in&q=${q}`, "both", opts);
    case "dramawave":
      return buzzFetch(ctx, r.base, `/api/search?lang=in&q=${q}`, "both", opts);
    case "reelshort":
      return buzzFetch(ctx, r.base, `/search?lang=in&q=${q}`, "both", opts);
    case "flextv":
      return buzzFetch(
        ctx,
        r.base,
        `/api/drama/search?keyword=${q}&page=${page}`,
        "both",
        opts,
      );
    case "pinedrama":
      // PineDrama's own layout (docs: pinedrama.goodbos.online/api.html):
      // root-level /search with the key as the `code` param.
      return buzzFetch(
        ctx,
        r.base,
        `/search?q=${q}&count=20&page=${page}&lang=id`,
        "code",
        opts,
      );
    case "melolo":
      // Melolo's own layout (docs: melolo.goodbos.online/api.html):
      // /api/search with the key as the `code` param.
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?lang=id&q=${q}`,
        "code",
        opts,
      );
    case "starshort":
      return buzzFetch(
        ctx,
        r.base,
        `/api/starshort/search?keyword=${q}&locale=id`,
        "code",
        opts,
      );
    case "freereels":
      // FreeReels search demands at least two words; its own error text
      // is surfaced for one-word queries.
      return buzzFetch(
        ctx,
        r.base,
        `/api/freereels/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "fundrama":
      return buzzFetch(
        ctx,
        r.base,
        `/api/fundrama/search?q=${q}&lang=id`,
        "code",
        opts,
      );
    case "microdrama":
      return buzzFetch(
        ctx,
        r.base,
        `/api/microdrama/search?q=${q}&lang=id`,
        "code",
        opts,
      );
    case "dotdrama":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "rapidtv":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "dramabite":
      return buzzFetch(
        ctx,
        r.base,
        `/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "cubetv":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?lang=id&q=${q}&page=${page}`,
        "both",
        opts,
      );
    case "flareflow":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?lang=id&q=${q}`,
        "code",
        opts,
      );
    case "serialplus":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?q=${q}&lang=id&page=${page}`,
        "code",
        opts,
      );
    case "shortswave":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?q=${q}&lang=id`,
        "code",
        opts,
      );
    case "reelife":
      return buzzFetch(
        ctx,
        r.base,
        `/api/v1/search?q=${q}&page=${page}&lang=id`,
        "both",
        opts,
      );
    case "topdrama": {
      // TopDrama documents no search endpoint; its /dramas/all returns
      // the whole catalog, filtered here by title.
      const all = await buzzFetch(
        ctx,
        r.base,
        `/dramas/all?lang=id`,
        "xtoken",
        opts,
      );
      if (!all.ok) return all;
      const needle = keyword.toLowerCase();
      const filtered = deepItems(all.data).filter((item) => {
        const rec = asRecord(item);
        if (!rec) return false;
        const title =
          firstString(rec, ["title", "name", "videoName"]) ?? "";
        return title.toLowerCase().includes(needle);
      });
      return { ok: true, data: filtered };
    }
    case "vigloo":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?keyword=${q}&lang=id`,
        "xtoken",
        opts,
      );
    case "flickreels":
      // FlickReels' Indonesian catalog is empty; its real catalog is
      // served with lang=en (verified live).
      return buzzFetch(
        ctx,
        r.base,
        `/search?q=${q}&lang=en`,
        "both",
        opts,
      );
    case "reelbuzz":
      return buzzFetch(
        ctx,
        r.base,
        `/api/search?q=${q}`,
        "code",
        opts,
      );
    case "happyshort":
      return buzzFetch(
        ctx,
        r.base,
        `/api/hs/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "stardusttv":
      return buzzFetch(
        ctx,
        r.base,
        `/video/search?keyword=${q}&page=1&page_size=24&lang=id_ID`,
        "both",
        opts,
      );
    case "storyreel":
      return buzzFetch(
        ctx,
        r.base,
        `/api/v1/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    case "moboreels":
      return buzzFetch(
        ctx,
        r.base,
        `/api/v1/search?q=${q}&lang=id`,
        "code",
        opts,
      );
    case "raptdrama":
      return buzzFetch(
        ctx,
        r.base,
        `/api/raptdrama/search?query=${q}&page=${page}`,
        "both",
        opts,
      );
    case "idrama": {
      // iDrama search (min. two words — the provider's own error is
      // surfaced for shorter queries). Records are stashed so a result
      // can be opened and played straight from the search page.
      const res = await idramaFetch(
        ctx,
        r,
        `/search?q=${q}&lang=id&page=${page}`,
        opts,
      );
      if (res.ok) await stashIdramaRecords(ctx, res.data);
      return res;
    }
    case "zebrashort":
      return buzzFetch(
        ctx,
        r.base,
        `/dramas?search=${q}&page=${page}&pagesize=20`,
        "xtoken",
        opts,
      );
    case "velolo":
      return buzzFetch(
        ctx,
        r.base,
        `/search?q=${q}&lang=id`,
        "both",
        opts,
      );
    default: {
      if (opts.fast) {
        return buzzFetch(
          ctx,
          r.base,
          `/api/${r.info.slug}/search?query=${q}&lang=id`,
          "both",
          opts,
        );
      }
      let result = await uniformFetch(ctx, r, "search", { query: keyword }, opts);
      if (!result.ok && !result.timeout) {
        // Some uniform-family hosts name the parameter "q" instead.
        const retry = await buzzFetch(
          ctx,
          r.base,
          `/api/${r.info.slug}/search?q=${q}&lang=id`,
          "both",
          opts,
        );
        if (retry.ok) result = retry;
      }
      return result;
    }
  }
}

// Finds the book record inside a detail payload, whatever envelope the
// provider wraps it in ({data}, {data.data.info}, {rows}, {video},
// {data.bookVo}, or an obfuscated wrapper like {dgiv:{bswitc:{…}}}).
function findBookRecord(
  node: unknown,
  depth = 0,
): Record<string, unknown> | null {
  const rec = asRecord(node);
  if (!rec || depth > 5) return null;
  const looksLikeBook =
    rec.bookId != null ||
    rec.id != null ||
    rec.playlet_id != null ||
    rec.shortPlayId != null ||
    rec.drama_id != null ||
    rec.dramaId != null ||
    rec.series_id != null ||
    rec.series_name != null ||
    rec.contentId != null ||
    rec.videoid != null ||
    rec.videoName != null ||
    rec.dshame != null ||
    rec.dcup != null ||
    rec.dbunch != null ||
    rec.title != null ||
    rec.bookName != null ||
    rec.name != null ||
    rec.nsin != null ||
    rec.nseri != null ||
    rec.nfreed != null;
  if (looksLikeBook) return rec;
  for (const key of ["data", "book", "detail", "info", "rows", "video", "bookVo"]) {
    const found = findBookRecord(rec[key], depth + 1);
    if (found) return found;
  }
  for (const v of Object.values(rec)) {
    const found = findBookRecord(v, depth + 1);
    if (found) return found;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Subscription helpers
// ---------------------------------------------------------------------------

const subscriptionView = z.object({
  state: z.enum(["none", "pending", "active", "expired"]),
  name: z.string().nullable(),
  whatsapp: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  priceIdr: z.number(),
  startsAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  daysLeft: z.number().nullable(),
});

type SubscriptionView = z.infer<typeof subscriptionView>;

type SubscriptionRow = typeof schema.subscriptions.$inferSelect;

function subscriptionRowView(row: SubscriptionRow | undefined): SubscriptionView {
  if (!row) {
    return {
      state: "none",
      name: null,
      whatsapp: null,
      paymentMethod: null,
      priceIdr: SUBSCRIPTION_PRICE_IDR,
      startsAt: null,
      expiresAt: null,
      daysLeft: null,
    };
  }
  const now = Date.now();
  let state: SubscriptionView["state"] = row.status;
  let daysLeft: number | null = null;
  if (row.status === "active" && row.expiresAt) {
    if (row.expiresAt.getTime() <= now) {
      state = "expired";
    } else {
      daysLeft = Math.ceil((row.expiresAt.getTime() - now) / 86400000);
    }
  }
  return {
    state,
    name: row.name,
    whatsapp: row.whatsapp,
    paymentMethod: row.paymentMethod ?? null,
    priceIdr: row.priceIdr,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    daysLeft,
  };
}

// ---------------------------------------------------------------------------
// Member login + admin approval helpers
// ---------------------------------------------------------------------------

// WhatsApp numbers are typed by customers in local form (08…) and stored
// as typed; matching always compares the canonical international form so
// "0812…" and "+62 812…" are the same member.
function normalizeWhatsapp(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits;
}

async function latestSubscriptionForWhatsapp(
  ctx: Ctx,
  normalizedWhatsapp: string,
): Promise<SubscriptionRow | undefined> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.subscriptions)
    .orderBy(desc(schema.subscriptions.id));
  return rows.find(
    (r) => normalizeWhatsapp(r.whatsapp) === normalizedWhatsapp,
  );
}

async function memberWhatsappForToken(
  ctx: Ctx,
  token: string,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.memberSessions)
    .where(eq(schema.memberSessions.token, token))
    .limit(1);
  const row = rows[0];
  return row ? normalizeWhatsapp(row.whatsapp) : null;
}

// Playback gate. Access follows the logged-in member's own subscription
// only (a pending member stays locked even if another order is active).
// Without a valid member token there is no subscription at all — a
// guest never inherits somebody else's active order.
async function hasActiveSubscription(
  ctx: Ctx,
  memberToken?: string | null,
): Promise<boolean> {
  if (!memberToken) return false;
  const wa = await memberWhatsappForToken(ctx, memberToken);
  if (!wa) return false;
  const row = await latestSubscriptionForWhatsapp(ctx, wa);
  return subscriptionRowView(row).state === "active";
}

// The admin token lives in the settings table (same pattern as the
// DramaBuzz key): set once from the admin page, never returned to any
// client. Approval actions compare the presented token against it.
async function getAdminToken(ctx: Ctx): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, "admin_token"))
    .limit(1);
  const value = rows[0]?.value?.trim();
  return value ? value : null;
}

async function requireAdmin(ctx: Ctx, presented: string): Promise<void> {
  const stored = await getAdminToken(ctx);
  if (!stored) {
    throw new Error(
      "Token admin belum diatur. Buka halaman Admin untuk membuat token pertama.",
    );
  }
  if (presented.trim() !== stored) {
    throw new Error("Token admin salah.");
  }
}

// ---------------------------------------------------------------------------
// Episode media: stream, subtitle tracks, audio languages, download file
// ---------------------------------------------------------------------------

// Display names for the language codes the DramaBuzz platforms use, keyed by
// primary subtag ("id-ID" / "id_ID" / "id" all map to "id").
const LANG_NAMES: Record<string, string> = {
  id: "Indonesia",
  in: "Indonesia",
  en: "English",
  ms: "Melayu",
  th: "ไทย (Thai)",
  vi: "Tiếng Việt",
  zh: "中文 (Chinese)",
  ko: "한국어 (Korean)",
  ja: "日本語 (Japanese)",
  hi: "हिन्दी (Hindi)",
  tr: "Türkçe",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  ar: "العربية (Arabic)",
  bn: "বাংলা (Bengali)",
  te: "తెలుగు (Telugu)",
  ta: "தமிழ் (Tamil)",
  pl: "Polski",
  ro: "Română",
  ru: "Русский",
  el: "Ελληνικά",
  nl: "Nederlands",
  sv: "Svenska",
  da: "Dansk",
  nb: "Norsk",
  no: "Norsk",
  hu: "Magyar",
  uk: "Українська",
  cs: "Čeština",
  fil: "Filipino",
  tl: "Filipino",
};

function langPrimary(code: string): string {
  return code.toLowerCase().replace("_", "-").split("-")[0] ?? "";
}

function langDisplayName(code: string): string {
  return LANG_NAMES[langPrimary(code)] ?? code;
}

type SubtitleTrack = { lang: string; label: string; url: string };

// Pulls the subtitle tracks an episode record carries, across the spellings
// the platforms use: DramaWave `subtitle_list` entries keep the file URL in
// `subtitle` and the language in `language`/`display_name`; NetShort watch
// answers `subtitles: [{lang: "id_ID", url}]` (already WebVTT); FlexTV
// episodes carry a `subtitle` array (empty on every title sampled); the
// generic shape is `subtitle_list`/`subtitles` entries with `url` + `lang`.
function extractSubtitles(raw: Record<string, unknown>): SubtitleTrack[] {
  const out: SubtitleTrack[] = [];
  const seen = new Set<string>();
  for (const key of ["subtitle_list", "subtitleList", "subtitles", "subtitle"]) {
    const list = raw[key];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      const rec = asRecord(entry);
      if (!rec) continue;
      const url = firstString(rec, ["url", "path", "file", "subtitle", "link"]);
      const lang = firstString(rec, [
        "language",
        "lang",
        "locale",
        "code",
        "srclang",
      ]);
      if (!url || !lang || seen.has(lang)) continue;
      seen.add(lang);
      const label =
        firstString(rec, ["display_name", "displayName", "label", "name"]) ??
        langDisplayName(lang);
      out.push({ lang, label, url });
    }
  }
  return out;
}

// A direct downloadable file for the episode, when the provider serves one:
// DramaBox and NetShort hand out plain MP4 URLs (their CDNs answer CORS
// `*`, so the browser can save the file). HLS-only providers return null
// here and the client assembles the episode from its HLS segments instead.
function pickDownloadFile(
  raw: Record<string, unknown>,
  streamUrl: string,
): string | null {
  const isMp4 = (u: string) => u.split("?")[0]?.toLowerCase().endsWith(".mp4");
  for (const key of [
    "videoUrl720",
    "videoUrl",
    "videoUrl1080",
    "videoUrl540",
    "url",
    "video_url",
    "playUrl",
  ]) {
    const v = raw[key];
    if (typeof v === "string" && v !== "" && isMp4(v)) return v;
  }
  return isMp4(streamUrl) ? streamUrl : null;
}

type EpisodeMedia = {
  streamUrl: string;
  qualities: string[];
  subtitles: SubtitleTrack[];
  downloadUrl: string | null;
  downloadKind: "mp4" | "hls";
  // CENC content key (AES-128, hex) for the stream file when the
  // provider's play response supplied one (Melolo); null otherwise.
  contentKey: string | null;
  // When set, the stream is an HLS playlist the viewer's browser
  // cannot decode as served (iDrama HEVC for a non-HEVC browser):
  // getPlayUrl then reports a file stream and prepareMediaFile
  // transcodes the playlist server-side into an H.264 file, cached
  // under this stable key (the signed playlist URL itself rotates
  // per fetch, so it can never be the cache key). Absent/null for
  // every ordinary stream.
  hlsPrepareKey?: string | null;
};

type MediaResult =
  | { ok: true; media: EpisodeMedia }
  | { ok: false; kind: "not_connected" | "api_error"; message: string };

// Fetches a playlist URL the way the media proxy would and reports only
// the HTTP status (0 = network failure, verdict unknown). Used to prove
// a signed stream URL is actually servable before it is handed to the
// player — a URL that merely looks right can still be dead (GoodShort).
async function probePlaylistStatus(url: string): Promise<number> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
      signal: AbortSignal.timeout(12000),
    });
    await res.text().catch(() => "");
    return res.status;
  } catch {
    return 0;
  }
}

// RapidTV's catalog items carry ONE direct-video set per title in the
// obfuscated `fbeer` field: [{Bbar: mp4 url, Dweath: "720P",
// Wempl: 720, Dcon: duration seconds, …}] — verified live 2026-12-06
// (valid MP4s, HTTP 200, on rapidttv.timeappmarketing.com; the auth_key
// in each URL lives ~2 days, so URLs are always resolved fresh from
// the list, never cached). There is exactly one set per title and
// nothing in the payload says which episode it belongs to, so callers
// present it honestly as the title's video — never as "Episode 1".
// RapidTV's documented per-episode endpoint (/api/drama/:id/:ep)
// answers "EPn not found" for catalog ids and its detail answers null.
function extractRapidTvTitleVideo(
  rec: Record<string, unknown>,
): { url: string; qualities: string[]; durationSeconds: number | null } | null {
  if (!Array.isArray(rec.fbeer)) return null;
  const entries = rec.fbeer
    .map((e) => asRecord(e))
    .filter((e): e is Record<string, unknown> => e != null)
    .filter((e) => typeof e.Bbar === "string" && e.Bbar !== "");
  if (entries.length === 0) return null;
  const labelOf = (e: Record<string, unknown>): string | null =>
    typeof e.Dweath === "string"
      ? e.Dweath.replace(/p$/i, "")
      : typeof e.Wempl === "number"
        ? String(e.Wempl)
        : null;
  const qualities: string[] = [];
  for (const e of entries) {
    const label = labelOf(e);
    if (label && !qualities.includes(label)) qualities.push(label);
  }
  const preferred =
    entries.find((e) => labelOf(e) === "720") ??
    entries.find((e) => labelOf(e) === "540") ??
    entries.find((e) => labelOf(e) === "480") ??
    entries.find((e) => labelOf(e) === "360") ??
    entries[0];
  if (!preferred || typeof preferred.Bbar !== "string") return null;
  return {
    url: preferred.Bbar,
    qualities,
    durationSeconds: toNumber(preferred.Dcon),
  };
}

// Finds one title's raw record in RapidTV's catalog list — the only
// place its playable video (and its episode count) lives. The catalog
// holds ~239 titles; the list serves 50/page.
async function findRapidTvListRecord(
  ctx: Ctx,
  r: Resolved,
  dramaId: string,
): Promise<Record<string, unknown> | null> {
  for (let page = 1; page <= 6; page++) {
    const list = await buzzFetch(
      ctx,
      r.base,
      `/api/drama/list?lang=id&page=${page}&limit=50`,
      "both",
      { timeoutMs: 15000, maxRetries: 0 },
    );
    if (!list.ok) return null;
    const items = deepItems(list.data);
    if (items.length === 0) return null;
    for (const item of items) {
      const mapped = anyItemToDrama(item, r.info.slug);
      if (mapped && mapped.id === dramaId) {
        return asRecord(item);
      }
    }
    if (items.length < 50) return null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// iDrama adapter (bespoke, from its official docs + live probe 2026-12-06)
// ---------------------------------------------------------------------------
//
// iDrama (idrama.goodbos.online) is only PARTIALLY active, and its
// DramaBuzz directory entry still says "maintenance" — a stale label:
// verified live 2026-12-06, the host serves its full catalog with the
// DramaBuzz key (root-level endpoints, key as the `code` param, lang
// "id" — "in" is rejected):
//   /hot?lang=id            → {hot_drama_list, new_drama_list,
//                              recommend_plays, hot_search_list}
//   /home?lang=id           → {list: [{key, title, sub_navs}]} (tabs)
//   /tab/:channel?lang=id   → [ {id: "section_…", title, short_plays} ]
//   /section/:id?lang=id&page=N → {short_plays, has_more, next_cursor}
//   /search?q=&lang=id&page=N   → {results, page:{total_record, …}}
// Every catalog record is self-contained: id, short_play_name,
// cover_url, introduction, current_count (episode count),
// start_charge_point, category_tag/content_tag [{tag_local}], and
// read_progress_episode — ALWAYS episode 1 (episode_order 1) — whose
// play_info_list carries the episode-1 streams.
//
// What does NOT work at the provider (verified across many variations,
// do NOT call these): /drama and /episodes answer {"error":"参数错误"}
// for every id; /unlock hangs (the upstream account behind the
// DramaBuzz key has no unlock entitlement at all); /play answers
// "Episode locked or not found" for every episode. So:
//   - detail is SYNTHESIZED from the title's catalog record (records
//     are stashed server-side whenever a list containing them is
//     served — there is no by-id endpoint to fetch one from);
//   - the episode list is synthesized 1..current_count;
//   - ONLY episode 1 can play, from the record's play_info_list
//     (720p preferred, 540p fallback; the 1080p entry is VIP with an
//     empty URL and is never offered). The URLs are signed and live
//     ~99 minutes, so a play NEVER reuses a record older than the
//     fresh window below without re-fetching it first — and the
//     resolved stream URL itself is never catalog-cached (getPlayUrl
//     is not a cached action);
//   - episodes 2+ are locked AT THE PROVIDER (50 coins each from
//     start_charge_point on; the upstream account cannot unlock even
//     the free ones), surfaced honestly via providerLockedFrom /
//     providerLockMessage instead of the site's subscription lock.
// /tab and /section intermittently answer {"error":"用户安全参数错误"}
// (a transient upstream security check that escalates under bursts of
// rapid calls and clears after a short cooldown); idramaFetch retries
// that specific body with backoff, and the browse walk paces itself.
// Streams are HLS (some playlists AES-128-encrypted via EXT-X-KEY —
// hls.js handles that natively through the existing media proxy, which
// registers the key URI from the playlist like any other child URL).

const IDRAMA_LOCK_MESSAGE =
  "Di iDrama, judul ini hanya bisa ditonton Episode 1-nya di sini. Episode berikutnya terkunci dari sananya dan tidak terbuka dengan langganan.";

const IDRAMA_SECURITY_ERROR = "用户安全参数错误";

// buzzFetch with iDrama's retry rule for its intermittent
// security-parameter error body (HTTP 200 + {"error": …}), which
// buzzFetch itself reports as a deterministic failure. The error is
// rate-sensitive (verified live: bursts of calls escalate it, a short
// cooldown clears it), so retries back off instead of hammering.
async function idramaFetch(
  ctx: Ctx,
  r: Resolved,
  path: string,
  opts: BuzzFetchOptions = {},
): Promise<ApiResult> {
  const attempts = opts.fast ? 2 : 3;
  const backoffMs = [1200, 2500];
  let last: ApiResult | null = null;
  for (let i = 0; i < attempts; i++) {
    const res = await buzzFetch(ctx, r.base, path, "code", {
      timeoutMs: opts.timeoutMs ?? 20000,
      maxRetries: opts.maxRetries ?? 1,
    });
    if (res.ok) return res;
    last = res;
    if (!res.message.includes(IDRAMA_SECURITY_ERROR)) return res;
    if (i < attempts - 1) {
      await new Promise((resolve) =>
        setTimeout(resolve, backoffMs[i] ?? 2500),
      );
    }
  }
  return (
    last ?? {
      ok: false,
      kind: "api_error",
      message: "iDrama tidak merespons.",
    }
  );
}

// Collects every iDrama catalog record inside a list payload (hot
// lists, tab sections, section pages, search results), keyed by id.
function collectIdramaRecords(
  raw: unknown,
  out: Map<string, Record<string, unknown>>,
  depth = 0,
): void {
  if (depth > 6 || raw == null) return;
  if (Array.isArray(raw)) {
    for (const el of raw) collectIdramaRecords(el, out, depth + 1);
    return;
  }
  const rec = asRecord(raw);
  if (!rec) return;
  if (typeof rec.short_play_name === "string" && rec.id != null) {
    out.set(String(rec.id), rec);
  }
  for (const v of Object.values(rec)) {
    if (v != null && typeof v === "object") {
      collectIdramaRecords(v, out, depth + 1);
    }
  }
}

// iDrama has no by-id record endpoint, so the records its lists carry
// are stashed in the catalog cache (keyed per title) for the detail /
// episode / play synthesis to resolve from later.
async function stashIdramaRecords(ctx: Ctx, raw: unknown): Promise<void> {
  const found = new Map<string, Record<string, unknown>>();
  collectIdramaRecords(raw, found);
  for (const [id, rec] of found) {
    await writeCatalogCache(ctx, `idrama:record:${id}`, rec);
  }
}

async function loadIdramaRecord(
  ctx: Ctx,
  dramaId: string,
): Promise<{ rec: Record<string, unknown>; at: number } | null> {
  const hit = await readCatalogCache<Record<string, unknown>>(
    ctx,
    `idrama:record:${dramaId}`,
  );
  if (!hit) return null;
  return { rec: hit.data, at: hit.at };
}

// Re-fetches the fresh lists that can carry this title (the /hot lists
// first, then a search on the title's own words) and returns the
// title's record FROM THOSE RESPONSES when present — never the older
// stash, which is exactly what a refresh must not mistake for fresh.
async function refreshIdramaRecord(
  ctx: Ctx,
  r: Resolved,
  dramaId: string,
  knownTitle: string | null,
): Promise<Record<string, unknown> | null> {
  const fromPayload = (raw: unknown) => {
    const map = new Map<string, Record<string, unknown>>();
    collectIdramaRecords(raw, map);
    return map.get(dramaId) ?? null;
  };
  const hot = await idramaFetch(ctx, r, `/hot?lang=id`, {
    timeoutMs: 15000,
    maxRetries: 0,
  });
  if (hot.ok) {
    await stashIdramaRecords(ctx, hot.data);
    const rec = fromPayload(hot.data);
    if (rec) return rec;
  }
  if (knownTitle) {
    // iDrama search demands at least two words; the title's first
    // three words (minus "(Sulih Suara)"-style prefixes) are the most
    // specific query available for this title.
    const words = knownTitle
      .replace(/\([^)]*\)/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3);
    if (words.length >= 2) {
      const q = encodeURIComponent(words.join(" "));
      for (let page = 1; page <= 2; page++) {
        const res = await idramaFetch(
          ctx,
          r,
          `/search?q=${q}&lang=id&page=${page}`,
          { timeoutMs: 15000, maxRetries: 0 },
        );
        if (!res.ok) break;
        await stashIdramaRecords(ctx, res.data);
        const rec = fromPayload(res.data);
        if (rec) return rec;
        const meta = asRecord(asRecord(res.data)?.page);
        const totalPages = meta ? toNumber(meta.total_page) : null;
        if (totalPages != null && page >= totalPages) break;
      }
    }
  }
  return null;
}

// A stashed record younger than this is used for playback as-is; an
// older one is re-fetched first (its signed URLs live ~99 minutes).
const IDRAMA_PLAY_FRESH_MS = 45 * 60 * 1000;
// Past this age the signed URLs are certainly dead, so a failed
// refresh means no playback rather than a dead URL in the player.
const IDRAMA_PLAY_MAX_STASH_MS = 90 * 60 * 1000;

async function resolveIdramaRecord(
  ctx: Ctx,
  r: Resolved,
  dramaId: string,
  mode: "meta" | "play",
): Promise<Record<string, unknown> | null> {
  const stash = await loadIdramaRecord(ctx, dramaId);
  if (mode === "meta") {
    // Metadata (title, cover, synopsis, counts) does not expire; any
    // stash serves, and a refresh is only needed when none exists.
    if (stash) return stash.rec;
    return refreshIdramaRecord(ctx, r, dramaId, null);
  }
  if (stash && Date.now() - stash.at < IDRAMA_PLAY_FRESH_MS) {
    return stash.rec;
  }
  const title = stash
    ? (firstString(stash.rec, ["short_play_name"]) ?? null)
    : null;
  const fresh = await refreshIdramaRecord(ctx, r, dramaId, title);
  if (fresh) return fresh;
  if (stash && Date.now() - stash.at < IDRAMA_PLAY_MAX_STASH_MS) {
    return stash.rec;
  }
  return null;
}

// Picks the episode-1 stream out of a catalog record's
// read_progress_episode.play_info_list. Entries that are VIP (the
// 1080p entry, whose URL is empty at the provider) or carry no URL
// are never offered. Default order is 720p first, 540p fallback.
// iDrama encodes in HEVC/H.265 — at 720p generally and at 540p on
// some titles (both verified live 2026-12-06 by ffmpeg probe) —
// and browsers without HEVC decode (most desktop/Android Chrome
// builds) stall on an HEVC stream. When the caller reports the
// viewer's browser cannot decode HEVC, the best H.264-flagged
// rendition is chosen when one exists; when none does, the caller
// routes the chosen rendition through server-side transcoding
// (see the `avc` flag on the return value).
function idramaEpisodeOneStream(
  rec: Record<string, unknown>,
  supportsHevc?: boolean,
): {
  url: string;
  qualities: string[];
  subtitles: SubtitleTrack[];
  definition: string | null;
  // True only when the chosen rendition is positively flagged H.264.
  // iDrama also ships HEVC at 540p on some titles (verified live), so
  // anything not positively AVC is treated as undecodable for a
  // non-HEVC browser and routed through server-side transcoding.
  avc: boolean;
} | null {
  const rpe = asRecord(rec.read_progress_episode);
  if (!rpe) return null;
  const list = Array.isArray(rpe.play_info_list) ? rpe.play_info_list : [];
  const entries = list
    .map((e) => asRecord(e))
    .filter((e): e is Record<string, unknown> => e != null)
    .filter(
      (e) =>
        e.is_vip !== true &&
        typeof e.play_url === "string" &&
        e.play_url !== "",
    );
  const labelOf = (e: Record<string, unknown>): string | null =>
    typeof e.definition === "string"
      ? e.definition.replace(/p$/i, "")
      : null;
  const qualities: string[] = [];
  for (const e of entries) {
    const label = labelOf(e);
    if (label && !qualities.includes(label)) qualities.push(label);
  }
  const codecOf = (e: Record<string, unknown>): string =>
    typeof e.codec === "string" ? e.codec.toLowerCase() : "";
  const isHevc = (e: Record<string, unknown>): boolean =>
    /hevc|hvc1|hev1/.test(codecOf(e));
  const isAvc = (e: Record<string, unknown>): boolean =>
    /avc|h\.?264|x264/.test(codecOf(e));
  const byLabel = (label: string) =>
    entries.find((e) => labelOf(e) === label);
  let chosen: Record<string, unknown> | undefined;
  if (supportsHevc === false) {
    const avc = entries.filter(isAvc);
    const nonHevc = entries.filter((e) => !isHevc(e));
    chosen =
      (avc.length > 0
        ? avc.reduce((a, b) =>
            Number(labelOf(b) ?? 0) > Number(labelOf(a) ?? 0) ? b : a,
          )
        : undefined) ??
      nonHevc.find((e) => labelOf(e) === "540") ??
      nonHevc[0] ??
      // No usable codec flags: take the smaller rendition — whether
      // it can be played as served is decided by the transcode flag
      // the caller derives from `avc` below, not by this choice.
      byLabel("540") ??
      entries[0];
  } else {
    chosen = byLabel("720") ?? byLabel("540") ?? entries[0];
  }
  if (!chosen || typeof chosen.play_url !== "string") return null;
  return {
    url: chosen.play_url,
    qualities,
    subtitles: extractSubtitles(rpe),
    definition: labelOf(chosen),
    avc: isAvc(chosen),
  };
}

// Resolves everything the player needs for one episode: the stream URL, the
// subtitle tracks the provider offers for it, and a downloadable file when
// the provider serves one directly. Shared by getPlayUrl, getSubtitleTrack,
// and getDownloadInfo so all three always agree.
async function fetchEpisodeMedia(
  ctx: Ctx,
  r: Resolved,
  dramaId: string,
  episode: number,
  opts?: { supportsHevc?: boolean },
): Promise<MediaResult> {
  const id = encodeURIComponent(dramaId);
  const name = r.info.name;
  const fail = (result: ApiResult): MediaResult =>
    result.ok
      ? { ok: false, kind: "api_error", message: "Terjadi kesalahan." }
      : { ok: false, kind: result.kind, message: result.message };

  if (r.family === "netshort") {
    // NetShort serves playback (and its subtitle tracks) from the watch
    // endpoint, not from the episode list.
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/watch/${id}/${episode}?lang=in`,
      "both",
    );
    if (!result.ok) return fail(result);
    const rec = asRecord(result.data);
    const inner = rec ? asRecord(rec.data) : null;
    const url =
      inner && typeof inner.videoUrl === "string" ? inner.videoUrl : null;
    if (!url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`,
      };
    }
    const subtitles = inner ? extractSubtitles(inner) : [];
    return {
      ok: true,
      media: {
        streamUrl: url,
        qualities: [],
        subtitles,
        // NetShort's watch URL has no .mp4 suffix (it is a signed token
        // URL), but it serves Content-Type: video/mp4 — verified live — so
        // it is directly downloadable.
        downloadUrl: url,
        downloadKind: "mp4",
        contentKey: null,
      },
    };
  }

  if (r.family === "pinedrama") {
    // PineDrama resolves one episode per call: /episode?id=&ep= answers
    // { best_url, quality, episode_num, … } with a direct MP4 file.
    const result = await buzzFetch(
      ctx,
      r.base,
      `/episode?id=${id}&ep=${episode}&lang=id`,
      "code",
    );
    if (!result.ok) return fail(result);
    const rec = asRecord(result.data);
    const inner = rec ? (asRecord(rec.data) ?? rec) : null;
    const stream = inner
      ? extractStream(inner)
      : { url: null, qualities: [] as string[], contentKey: null };
    if (!inner || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`,
      };
    }
    const qualities = [...stream.qualities];
    const qLabel =
      typeof inner.quality === "string"
        ? (/(\d{3,4})/.exec(inner.quality)?.[1] ?? null)
        : null;
    if (qLabel && !qualities.includes(qLabel)) qualities.push(qLabel);
    // best_url is a direct MP4 (per PineDrama's docs), usually behind a
    // signed token URL with no .mp4 suffix — like NetShort, the stream
    // URL itself is the downloadable file unless it is an HLS playlist.
    const downloadUrl =
      pickDownloadFile(inner, stream.url) ??
      (stream.url.includes(".m3u8") ? null : stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities,
        subtitles: extractSubtitles(inner),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey,
      },
    };
  }

  if (r.family === "idrama") {
    // Only episode 1 exists as a stream (in the catalog record
    // itself); episodes 2+ are locked at the provider — see the
    // adapter notes above fetchEpisodeMedia.
    if (episode !== 1) {
      return { ok: false, kind: "api_error", message: IDRAMA_LOCK_MESSAGE };
    }
    const rec = await resolveIdramaRecord(ctx, r, dramaId, "play");
    if (!rec) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode 1 judul ini belum bisa diambil dari ${name}: URL putar iDrama bertanda tangan dan hanya hidup sebentar, dan katalognya sedang tidak bisa dimuat ulang. Buka kembali judul ini dari katalog iDrama lalu coba lagi.`,
      };
    }
    const stream = idramaEpisodeOneStream(rec, opts?.supportsHevc);
    if (!stream) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode 1 judul ini.`,
      };
    }
    const transcode =
      opts?.supportsHevc === false && !stream.avc;
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        // On the transcode path only the chosen rendition is ever
        // prepared into the file, so only its quality is reported —
        // offering the other one would promise a choice the prepared
        // file does not contain.
        qualities:
          transcode && stream.definition
            ? [stream.definition]
            : stream.qualities,
        subtitles: stream.subtitles,
        // HLS only (some playlists AES-128-encrypted): playback goes
        // through the media proxy; downloads assemble via the HLS
        // path, which refuses encrypted playlists honestly.
        downloadUrl: null,
        downloadKind: "hls",
        contentKey: null,
        // A non-HEVC browser gets a rendition it cannot decode
        // whenever the catalog offers no H.264 rendition (iDrama is
        // HEVC-only on some titles): prepareMediaFile then
        // transcodes the playlist into an H.264 file server-side
        // and the player plays that file instead. The key is stable
        // per title + rendition because the signed URL rotates.
        hlsPrepareKey: transcode
          ? `idrama|${dramaId}|1|${stream.definition ?? "auto"}`
          : null,
      },
    };
  }

  // Watch-style families: a dedicated per-episode endpoint returns the
  // stream record directly (no episode list involved).
  const watchPaths: Partial<
    Record<Family, { path: string; auth: AuthStyle }>
  > = {
    melolo: { path: `/api/video?id=${id}&ep=${episode}`, auth: "code" },
    starshort: {
      path: `/api/starshort/watch/${id}/${episode}?locale=id`,
      auth: "code",
    },
    microdrama: {
      path: `/api/microdrama/play/${id}/${episode}?lang=id`,
      auth: "code",
    },
    dotdrama: { path: `/api/drama/${id}/${episode}`, auth: "both" },
    reelife: {
      path: `/api/v1/play/${id}/${episode}?lang=id`,
      auth: "both",
    },
    reelbuzz: {
      path: `/api/drama/play?dramaId=${id}&ep=${episode}`,
      auth: "code",
    },
    topdrama: {
      path: `/dramas/${id}/episodes/${episode}?lang=id`,
      auth: "xtoken",
    },
    zebrashort: {
      path: `/dramas/${id}/play/${episode}`,
      auth: "xtoken",
    },
  };
  const watchSpec = watchPaths[r.family];
  if (watchSpec) {
    const result = await buzzFetch(ctx, r.base, watchSpec.path, watchSpec.auth);
    if (!result.ok) return fail(result);
    // The stream record may sit at the top level or one envelope down
    // ({data:{…}}); try each candidate until one yields a stream URL.
    const outer = asRecord(result.data);
    const candidates = [
      outer,
      outer ? asRecord(outer.data) : null,
      findBookRecord(result.data),
    ].filter((c): c is Record<string, unknown> => c != null);
    let rec: Record<string, unknown> | null = null;
    let stream = { url: null as string | null, qualities: [] as string[], contentKey: null as string | null };
    for (const candidate of candidates) {
      const s = extractStream(candidate);
      if (s.url) {
        rec = candidate;
        stream = s;
        break;
      }
      if (!rec) rec = candidate;
    }
    if (!rec || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`,
      };
    }
    // Several watch endpoints serve a direct MP4 whose URL carries no
    // .mp4 suffix (Melolo, DotDrama, ReelBuzz): the stream URL itself is
    // the downloadable file unless it is an HLS playlist.
    const downloadUrl =
      pickDownloadFile(rec, stream.url) ??
      (stream.url.includes(".m3u8") ? null : stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities: stream.qualities,
        subtitles: extractSubtitles(rec),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey,
      },
    };
  }

  if (r.family === "happyshort") {
    // HappyShort's play endpoint takes the EPISODE id (from its episode
    // list), not the episode number.
    const eps = await buzzFetch(
      ctx,
      r.base,
      `/api/hs/episodes?id=${id}&lang=id`,
      "both",
    );
    if (!eps.ok) return fail(eps);
    const rows = parseEpisodes(eps.data);
    const row =
      rows.find((e) => e.number === episode) ?? rows[episode - 1];
    const epId = row ? firstString(row.raw, ["id"]) : null;
    if (!row || !epId) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`,
      };
    }
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/hs/play?id=${id}&ep=${encodeURIComponent(epId)}&lang=id`,
      "both",
    );
    if (!result.ok) return fail(result);
    // The direct file URL (cdn_url) sits on the outer record.
    const rec = asRecord(result.data) ?? findBookRecord(result.data);
    const stream = rec
      ? extractStream(rec)
      : { url: null, qualities: [] as string[], contentKey: null };
    if (!rec || !stream.url) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak mengembalikan URL video untuk episode ${episode}.`,
      };
    }
    const downloadUrl = pickDownloadFile(rec, stream.url);
    return {
      ok: true,
      media: {
        streamUrl: stream.url,
        qualities: stream.qualities,
        subtitles: extractSubtitles(rec),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: stream.contentKey,
      },
    };
  }

  if (r.family === "rapidtv") {
    // RapidTV's documented per-episode endpoint does not know its own
    // catalog ids (verified live 2026-12-06: /api/drama/:id/1 answers
    // {"error": "EP1 not found. Total: 0"} and the detail answers
    // null). The one playable video a title has is the direct MP4 set
    // in the `fbeer` field of its catalog list record (see
    // extractRapidTvTitleVideo): one video per title with NO episode
    // mapping, so it is served for the title-video slot (episode 1 in
    // the site's numbering) and presented as the title's video, never
    // as a confirmed Episode 1. Other episode numbers still try the
    // documented endpoint first, then answer honestly.
    if (episode === 1) {
      const record = await findRapidTvListRecord(ctx, r, dramaId);
      const video = record ? extractRapidTvTitleVideo(record) : null;
      if (video) {
        return {
          ok: true,
          media: {
            streamUrl: video.url,
            qualities: video.qualities,
            subtitles: [],
            // The fbeer URL is a direct MP4 file — the same URL is
            // the downloadable file (prepareMediaFile copies it into
            // this site's storage before its auth_key expires).
            downloadUrl: video.url,
            downloadKind: "mp4",
            contentKey: null,
          },
        };
      }
    }
    const play = await buzzFetch(
      ctx,
      r.base,
      `/api/drama/${id}/${episode}?lang=id`,
      "both",
      { timeoutMs: 15000, maxRetries: 0 },
    );
    if (play.ok) {
      const outer = asRecord(play.data);
      const candidates = [
        outer,
        outer ? asRecord(outer.data) : null,
        findBookRecord(play.data),
      ].filter((c): c is Record<string, unknown> => c != null);
      const rows = parseEpisodes(play.data);
      const row =
        rows.find((e) => e.number === episode) ?? rows[episode - 1];
      if (row) candidates.push(row.raw);
      for (const candidate of candidates) {
        const s = extractStream(candidate);
        if (s.url) {
          const downloadUrl = pickDownloadFile(candidate, s.url);
          return {
            ok: true,
            media: {
              streamUrl: s.url,
              qualities: s.qualities,
              subtitles: extractSubtitles(candidate),
              downloadUrl,
              downloadKind: downloadUrl ? "mp4" : ("hls" as const),
              contentKey: s.contentKey,
            },
          };
        }
      }
    }
    return {
      ok: false,
      kind: "api_error",
      message:
        episode === 1
          ? "Episode 1 judul ini belum bisa diambil dari RapidTV. Coba lagi nanti, atau tonton judul yang sama di FunDrama."
          : "Di RapidTV judul ini hanya ada Episode 1-nya. Untuk episode berikutnya, tonton judul yang sama di FunDrama.",
    };
  }

  if (r.family === "shortswave") {
    // ShortsWave streams live at a documented URL pattern built from
    // the drama id + the chapter's own id; the playlist itself needs
    // no key (its segments are signed).
    const eps = await buzzFetch(
      ctx,
      r.base,
      `/api/drama/${id}/episodes?lang=id`,
      "code",
    );
    if (!eps.ok) return fail(eps);
    const rows = parseEpisodes(eps.data);
    const row =
      rows.find((e) => e.number === episode) ?? rows[episode - 1];
    const chapterId = row ? firstString(row.raw, ["chapter_id"]) : null;
    if (!row || !chapterId) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`,
      };
    }
    const streamUrl = `${r.base}/api/stream/${encodeURIComponent(dramaId)}/${encodeURIComponent(chapterId)}/v.m3u8?lang=id`;
    return {
      ok: true,
      media: {
        streamUrl,
        qualities: [],
        subtitles: [],
        downloadUrl: null,
        downloadKind: "hls",
        contentKey: null,
      },
    };
  }

  if (r.family === "goodshort") {
    // GoodShort playback resolves from /batchload FIRST (verified live
    // 2026-12-06): each episode there carries videos[].filePath — an
    // HLS playlist on GoodShort's own host
    // (goodshort.goodbos.online/hls/{chapterId}?bookId=…&q=720p) whose
    // segment URLs carry NO token; the playlist answers 200 and its
    // segments 206. The older /chapters lists are only a fallback:
    // their signed CDN URLs still carry a token that expired
    // 2026-10-19 (a fresh chapters call reissues the identical token)
    // and the CDN answers 403. Before handing a URL to the player,
    // prove the playlist itself answers; a 403 candidate is skipped,
    // never served. If every source is rejected, say so honestly on
    // the provider's pages instead of leaving a dead player.
    type Pick = {
      url: string;
      stream: ReturnType<typeof extractStream>;
      raw: Record<string, unknown>;
    };
    const pickFrom = (data: unknown): Pick | null => {
      const rows = parseEpisodes(data);
      const row =
        rows.find((e) => e.number === episode) ?? rows[episode - 1];
      if (!row) return null;
      const stream = extractStream(row.raw);
      if (!stream.url) return null;
      return { url: stream.url, stream, raw: row.raw };
    };
    const seen = new Set<string>();
    let accepted: Pick | null = null;
    let sawForbidden = false;
    const consider = async (pick: Pick | null): Promise<void> => {
      if (!pick || accepted || seen.has(pick.url)) return;
      seen.add(pick.url);
      // The batchload filePath playlists live under /hls/ and carry no
      // .m3u8 suffix — they are playlists all the same, so probe them
      // exactly like the .m3u8 candidates.
      if (!pick.url.includes(".m3u8") && !pick.url.includes("/hls/")) {
        accepted = pick;
        return;
      }
      const status = await probePlaylistStatus(pick.url);
      if (status === 403) {
        sawForbidden = true;
        return;
      }
      // 200 (servable) or 0 (probe itself failed — do not block
      // playback on an inconclusive check).
      accepted = pick;
    };
    const batch = await buzzFetch(
      ctx,
      r.base,
      `/batchload/${id}?lang=in`,
      "code",
    );
    if (batch.ok) await consider(pickFrom(batch.data));
    if (!accepted) {
      const chapters = await buzzFetch(
        ctx,
        r.base,
        `/chapters/${id}?lang=in`,
        "code",
      );
      if (chapters.ok) {
        await consider(pickFrom(chapters.data));
      } else if (!batch.ok && seen.size === 0) {
        return fail(chapters);
      }
    }
    if (!accepted && seen.size === 0) {
      return {
        ok: false,
        kind: "api_error",
        message: `Episode ${episode} tidak ditemukan di ${name}.`,
      };
    }
    if (!accepted) {
      const alt = await buzzFetch(
        ctx,
        r.base,
        `/chapters/${id}?lang=id`,
        "code",
        { timeoutMs: 15000, maxRetries: 0 },
      );
      if (alt.ok) await consider(pickFrom(alt.data));
    }
    if (!accepted) {
      return {
        ok: false,
        kind: "api_error",
        message: sawForbidden
          ? `Playlist ${name} ditolak servernya (HTTP 403) dari semua sumber URL episode ini, jadi episode ini belum bisa diputar. Coba lagi nanti, atau pilih judul/provider lain.`
          : `${name} tidak mengembalikan URL video untuk episode ini.`,
      };
    }
    const acc: Pick = accepted;
    const downloadUrl = pickDownloadFile(acc.raw, acc.url);
    return {
      ok: true,
      media: {
        streamUrl: acc.url,
        qualities: acc.stream.qualities,
        subtitles: extractSubtitles(acc.raw),
        downloadUrl,
        downloadKind: downloadUrl ? "mp4" : "hls",
        contentKey: acc.stream.contentKey,
      },
    };
  }

  let result: ApiResult;
  if (r.family === "shortmax") {
    result = await buzzFetch(ctx, r.base, `/api/v1/alleps/${id}?lang=id`, "code");
  } else if (r.family === "dramawave") {
    result = await buzzFetch(ctx, r.base, `/api/drama/${id}?lang=in`, "both");
  } else if (r.family === "reelshort") {
    result = await buzzFetch(ctx, r.base, `/allepisodes/${id}?lang=in`, "both");
  } else if (r.family === "flextv") {
    result = await buzzFetch(ctx, r.base, `/api/allepisodes?id=${id}`, "both");
  } else if (BESPOKE_FAMILIES.has(r.family)) {
    const episodePaths: Partial<
      Record<Family, { path: string; auth: AuthStyle }>
    > = {
      freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
      fundrama: {
        path: `/api/fundrama/drama/${id}/episodes?lang=id`,
        auth: "code",
      },
      dramabite: { path: `/episodes/${id}?lang=id`, auth: "both" },
      cubetv: { path: `/api/episodes/${id}?lang=id`, auth: "both" },
      flareflow: { path: `/api/episodes?lang=id&id=${id}`, auth: "code" },
      serialplus: { path: `/api/episodes?id=${id}&lang=id`, auth: "code" },
      vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
      flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
      reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
      velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
      stardusttv: {
        path: `/video/episodes?vid=${id}&lang=id_ID`,
        auth: "both",
      },
      storyreel: { path: `/api/v1/alleps/${id}?lang=id`, auth: "both" },
      moboreels: { path: `/api/v1/series/${id}`, auth: "code" },
      raptdrama: { path: `/api/raptdrama/episodes?id=${id}`, auth: "both" },
    };
    const spec = episodePaths[r.family];
    if (!spec) {
      return {
        ok: false,
        kind: "api_error",
        message: `${name} tidak menyediakan daftar episode yang bisa diputar.`,
      };
    }
    result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
  } else {
    result = await uniformFetch(ctx, r, "allepisode", { bookId: dramaId });
  }
  if (!result.ok) return fail(result);
  const episodes = parseEpisodes(result.data);
  const ep =
    episodes.find((e) => e.number === episode) ?? episodes[episode - 1];
  if (!ep) {
    return {
      ok: false,
      kind: "api_error",
      message: `Episode ${episode} tidak ditemukan di ${name}.`,
    };
  }
  const stream = extractStream(ep.raw);
  if (!stream.url) {
    return {
      ok: false,
      kind: "api_error",
      message: `${name} tidak mengembalikan URL video untuk episode ini.`,
    };
  }
  const downloadUrl = pickDownloadFile(ep.raw, stream.url);
  return {
    ok: true,
    media: {
      streamUrl: stream.url,
      qualities: stream.qualities,
      subtitles: extractSubtitles(ep.raw),
      downloadUrl,
      downloadKind: downloadUrl ? "mp4" : "hls",
      contentKey: stream.contentKey,
    },
  };
}

// The audio languages a stream actually carries, read from the HLS master
// playlist's EXT-X-MEDIA audio renditions (DramaWave serves an Indonesian
// dub and the original English audio side by side this way). Best effort:
// any failure simply means the provider exposed no alternate audio list.
const audioLangCache = new Map<
  string,
  { at: number; langs: { code: string; name: string }[] }
>();

async function fetchHlsAudioLanguages(
  streamUrl: string,
): Promise<{ code: string; name: string }[]> {
  if (!streamUrl.includes(".m3u8")) return [];
  const cached = audioLangCache.get(streamUrl);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.langs;
  let langs: { code: string; name: string }[] = [];
  try {
    const res = await fetch(streamUrl, {
      headers: { "User-Agent": BROWSER_UA, Accept: "application/x-mpegURL" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const text = await res.text();
      const seen = new Set<string>();
      for (const line of text.split("\n")) {
        if (!line.startsWith("#EXT-X-MEDIA:") || !line.includes("TYPE=AUDIO")) {
          continue;
        }
        const nameMatch = /NAME="([^"]+)"/.exec(line);
        const langMatch = /LANGUAGE="([^"]+)"/.exec(line);
        const code = langMatch?.[1] ?? nameMatch?.[1];
        if (!code || seen.has(code)) continue;
        seen.add(code);
        langs.push({ code, name: langDisplayName(code) });
      }
    }
  } catch {
    langs = [];
  }
  if (audioLangCache.size > 60) audioLangCache.clear();
  audioLangCache.set(streamUrl, { at: Date.now(), langs });
  return langs;
}

// Determines whether a stream URL is an HLS playlist or a direct media
// file, so the player never has to guess from the URL string. Signed
// provider URLs (FlexTV) may carry no file extension at all; those are
// sniffed by reading only the first chunk of the response — an HLS
// playlist starts with #EXTM3U — and cancelling the rest.
const streamKindCache = new Map<string, "hls" | "file">();

async function detectStreamKind(url: string): Promise<"hls" | "file"> {
  const cached = streamKindCache.get(url);
  if (cached) return cached;
  const path = url.split("?")[0]?.toLowerCase() ?? "";
  let kind: "hls" | "file" | null = null;
  if (path.endsWith(".m3u8")) {
    kind = "hls";
  } else if (/\.(mp4|webm|mov|m4v)$/.test(path)) {
    kind = "file";
  } else {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": BROWSER_UA, Range: "bytes=0-2047" },
        signal: AbortSignal.timeout(8000),
      });
      const type = res.headers.get("content-type") ?? "";
      if (type.includes("mpegurl") || type.includes("m3u8")) {
        kind = "hls";
      } else if (res.body) {
        const reader = res.body.getReader();
        const first = await reader.read();
        await reader.cancel().catch(() => undefined);
        if (first.value && first.value.length > 0) {
          const head = new TextDecoder().decode(first.value.subarray(0, 16));
          kind = head.startsWith("#EXTM3U") ? "hls" : "file";
        }
      }
    } catch {
      kind = null;
    }
  }
  const resolved = kind ?? "file";
  if (streamKindCache.size > 100) streamKindCache.clear();
  streamKindCache.set(url, resolved);
  return resolved;
}

// Converts a subtitle file to WebVTT (the only format a <track> element
// renders). NetShort already serves WebVTT; DramaWave serves SRT, whose
// timestamps use commas and which needs the WEBVTT header.
function subtitleToVtt(raw: string): string {
  const text = raw.replace(/^\uFEFF/, "");
  if (/^\s*WEBVTT/.test(text)) return text;
  const body = text
    .replace(/(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/g, "$1.$2")
    .replace(/(\d{1,2}:\d{2}),(\d{1,3})/g, "$1.$2");
  return `WEBVTT\n\n${body.trim()}\n`;
}

// ---------------------------------------------------------------------------
// Server-side media proxy
// ---------------------------------------------------------------------------
//
// getPlayUrl / getDownloadInfo open a media session for the episode they
// resolved. A session remembers the exact stream/download URLs the server
// got from the provider, plus every URL those streams' playlists go on to
// reference. The client only ever sends a session id + a URL back to
// these actions; the server performs the actual provider fetch, so the
// viewer's browser never opens a connection to a provider host.

type MediaSession = {
  id: string;
  streamUrl: string;
  downloadUrl: string | null;
  downloadKind: "mp4" | "hls";
  // CENC content key for the episode file when the provider supplied
  // one (Melolo); prepareMediaFile uses it to decrypt server-side.
  contentKey: string | null;
  // Stable cache key when this session's HLS stream must be
  // transcoded server-side before the viewer's browser can play it
  // (iDrama HEVC for a non-HEVC browser); see EpisodeMedia.
  hlsPrepareKey: string | null;
  allowed: Set<string>;
  createdAt: number;
};

const mediaSessions = new Map<string, MediaSession>();
const MEDIA_SESSION_TTL_MS = 6 * 60 * 60 * 1000;
const MEDIA_SESSION_MAX = 100;
// One proxied playlist/segment/key response. Segments run ~0.2–4 MB; the
// cap only guards against a provider answering a segment request with a
// whole file.
const PROXY_MAX_BYTES = 16 * 1024 * 1024;
// A whole direct media file (DramaBox MP4 episodes run ~15 MB).
const MEDIA_FILE_MAX_BYTES = 250 * 1024 * 1024;

function createMediaSession(media: EpisodeMedia): string {
  const now = Date.now();
  for (const [id, s] of mediaSessions) {
    if (now - s.createdAt > MEDIA_SESSION_TTL_MS) mediaSessions.delete(id);
  }
  while (mediaSessions.size >= MEDIA_SESSION_MAX) {
    const oldest = mediaSessions.keys().next().value;
    if (oldest === undefined) break;
    mediaSessions.delete(oldest);
  }
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const allowed = new Set<string>([media.streamUrl]);
  if (media.downloadUrl) allowed.add(media.downloadUrl);
  mediaSessions.set(id, {
    id,
    streamUrl: media.streamUrl,
    downloadUrl: media.downloadUrl,
    downloadKind: media.downloadKind,
    contentKey: media.contentKey,
    hlsPrepareKey: media.hlsPrepareKey ?? null,
    allowed,
    createdAt: now,
  });
  return id;
}

function getMediaSession(id: string): MediaSession | null {
  const s = mediaSessions.get(id);
  if (!s) return null;
  if (Date.now() - s.createdAt > MEDIA_SESSION_TTL_MS) {
    mediaSessions.delete(id);
    return null;
  }
  return s;
}

// Every URL an HLS playlist references — variant/segment lines plus
// URI="…" attributes (keys, init maps, audio/subtitle renditions) —
// resolved against the playlist's own URL.
function playlistChildUrls(text: string, baseUrl: string): string[] {
  const out: string[] = [];
  const push = (raw: string) => {
    try {
      const u = new URL(raw, baseUrl);
      if (u.protocol === "https:" || u.protocol === "http:") {
        out.push(u.toString());
      }
    } catch {
      // malformed entry — not a URL the proxy may fetch
    }
  };
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      for (const m of line.matchAll(/URI="([^"]+)"/g)) {
        if (m[1]) push(m[1]);
      }
    } else {
      push(line);
    }
  }
  return out;
}

type ProxiedBytes = { bytes: Uint8Array; contentType: string };

async function fetchMediaBytes(
  url: string,
  timeoutMs: number,
  maxBytes: number,
): Promise<ProxiedBytes> {
  const res = await fetch(url, {
    headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Provider membalas HTTP ${res.status}.`);
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new Error("Berkas media terlalu besar.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > maxBytes) throw new Error("Berkas media terlalu besar.");
  return { bytes, contentType: res.headers.get("content-type") ?? "" };
}

function isPlaylistBytes(p: ProxiedBytes): boolean {
  if (p.contentType.includes("mpegurl") || p.contentType.includes("m3u8")) {
    return true;
  }
  return new TextDecoder().decode(p.bytes.subarray(0, 7)).startsWith("#EXTM3U");
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Minimal MP4 box sniff: finds the first video track's sample-entry
// format (avc1 / hvc1 / encv …) and whether the file carries CENC
// sample-encryption (a `senc` box in the sample table). Used to decide
// whether a direct file needs the privileged decrypt/transcode step
// before it can be served — H.264 files skip that step entirely.
function sniffMp4(bytes: Uint8Array): {
  format: string | null;
  encrypted: boolean;
} {
  const u32 = (off: number): number =>
    (((bytes[off] ?? 0) << 24) |
      ((bytes[off + 1] ?? 0) << 16) |
      ((bytes[off + 2] ?? 0) << 8) |
      (bytes[off + 3] ?? 0)) >>>
    0;
  const u64 = (off: number): number => u32(off) * 0x100000000 + u32(off + 4);
  const tag = (off: number): string =>
    String.fromCharCode(
      bytes[off] ?? 0,
      bytes[off + 1] ?? 0,
      bytes[off + 2] ?? 0,
      bytes[off + 3] ?? 0,
    );
  type Box = { offset: number; size: number; tag: string; body: number };
  const iter = (start: number, end: number): Box[] => {
    const out: Box[] = [];
    let off = start;
    while (off + 8 <= end) {
      let size = u32(off);
      let header = 8;
      if (size === 1) {
        size = u64(off + 8);
        header = 16;
      } else if (size === 0) {
        size = end - off;
      }
      if (size < header || off + size > end) break;
      out.push({ offset: off, size, tag: tag(off + 4), body: off + header });
      off += size;
    }
    return out;
  };
  const find = (start: number, end: number, t: string): Box | null =>
    iter(start, end).find((b) => b.tag === t) ?? null;
  const walk = (start: number, end: number, tags: string[]): Box | null => {
    let s = start;
    let e = end;
    let found: Box | null = null;
    for (const t of tags) {
      found = find(s, e, t);
      if (!found) return null;
      s = found.body;
      e = found.offset + found.size;
    }
    return found;
  };

  const moov = find(0, bytes.length, "moov");
  if (!moov) return { format: null, encrypted: false };
  for (const trak of iter(moov.body, moov.offset + moov.size)) {
    if (trak.tag !== "trak") continue;
    const stbl = walk(trak.body, trak.offset + trak.size, [
      "mdia",
      "minf",
      "stbl",
    ]);
    if (!stbl) continue;
    const stsd = find(stbl.body, stbl.offset + stbl.size, "stsd");
    if (!stsd) continue;
    // stsd body: version/flags (4) + entry_count (4), then the first
    // entry's size (4) + type (4).
    const format = tag(stsd.body + 12);
    const hasSenc = find(stbl.body, stbl.offset + stbl.size, "senc") != null;
    const isVideoEntry = ["avc1", "hvc1", "hev1", "encv", "mp4v", "vp09", "av01"].includes(
      format,
    );
    if (isVideoEntry || format === "enca") {
      return {
        format,
        encrypted: format === "encv" || format === "enca" || hasSenc,
      };
    }
  }
  return { format: null, encrypted: false };
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ---------------------------------------------------------------------------
// Bounded-slice media preparation
// ---------------------------------------------------------------------------
//
// Preparing a phone-unplayable file end to end (fetch the provider file,
// decrypt + transcode it through the privileged job pipeline, store the
// result) takes 30–90 s for a Melolo episode, while the daemon kills
// ANY action request — including async work detached from it — at a
// 30 s wall-clock budget ("web artifact daemon request exceeded
// 30000ms wall-clock budget", observed live in the player). A prepare
// that lives inside one request therefore can never finish in
// production: nothing is stored, the player's watchdog refreshes the
// session, and the next attempt restarts from zero — the phone loops
// on "Memuat video…" forever.
//
// So no prepare call ever waits for the whole pipeline. Each call
// advances it by ONE bounded slice and answers "preparing"; the client
// polls, and every slice's progress persists outside the request: the
// uploaded file and the transcoded output live in the host-side job
// directory (ffmpeg itself runs detached on the host), finished
// segments/files live in blob storage, and the current stage lives in
// the map below, keyed by the file's blob cache key — so polls, a
// retry, even a fresh media session for the same episode (the provider
// URL is stable) all continue the same preparation instead of
// restarting it.

type PrepareOutcome =
  | { status: "ok"; fileUrl: string }
  | { status: "preparing" }
  | { status: "api_error"; message: string };

// The privileged channel caps each call's payload at ~4 MiB, so job
// files cross in 1.5 MiB chunks (2 MiB base64) in both directions.
const MEDIA_JOB_CHUNK_BYTES = 1536 * 1024;

type FilePrepareStage = { jobId: string; startedAt: number };
const filePrepareStages = new Map<string, FilePrepareStage>();
const FILE_PREPARE_STALE_MS = 10 * 60 * 1000;

async function finishMediaJobQuiet(ctx: Ctx, jobId: string): Promise<void> {
  await ctx
    .executePrivileged(Privileged.mediaJobFinish, { jobId })
    .catch(() => undefined);
}

// Downloads a finished job's output back from the host in chunks (the
// privileged channel caps each call's payload at ~4 MiB).
async function readMediaJobOutput(
  ctx: Ctx,
  jobId: string,
  outputBytes: number,
): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let off = 0;
  while (off < outputBytes) {
    const res = await ctx.executePrivileged(Privileged.mediaJobRead, {
      jobId,
      offset: off,
      length: MEDIA_JOB_CHUNK_BYTES,
    });
    const chunk = base64ToBytes(res.chunkBase64);
    if (chunk.length === 0) {
      throw new Error("Server media mengembalikan potongan berkas kosong.");
    }
    parts.push(chunk);
    off += chunk.length;
    if (res.eof) break;
  }
  const total = parts.reduce((n, c) => n + c.byteLength, 0);
  if (total !== outputBytes) {
    throw new Error("Hasil penyiapan video tidak lengkap.");
  }
  const whole = new Uint8Array(total);
  let pos = 0;
  for (const c of parts) {
    whole.set(c, pos);
    pos += c.byteLength;
  }
  return whole;
}

// Advances the preparation of one direct media file by one slice.
// Slice 1 (no stage recorded): fetch the provider file and sniff it —
// a plain playable file is stored immediately ("ok"); a file needing
// decrypt/transcode is uploaded to a host job and its processing is
// started ("preparing", or "ok" when no transcode was needed).
// Later slices poll the host job; the slice that finds it done reads
// the output back and stores it ("ok").
async function advanceFilePrepare(
  ctx: Ctx,
  sourceUrl: string,
  contentKey: string | null,
): Promise<PrepareOutcome> {
  const cacheKey = `media-files/v3/${await sha256Hex(sourceUrl)}`;
  const head = await ctx.blobs.head(cacheKey);
  if (head) return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  const stage = filePrepareStages.get(cacheKey);
  try {
    if (stage) {
      const st = await ctx.executePrivileged(Privileged.mediaJobStatus, {
        jobId: stage.jobId,
      });
      if (st.state === "running") {
        if (Date.now() - stage.startedAt > FILE_PREPARE_STALE_MS) {
          filePrepareStages.delete(cacheKey);
          await finishMediaJobQuiet(ctx, stage.jobId);
          return {
            status: "api_error",
            message: "Penyiapan video terhenti di server. Coba lagi.",
          };
        }
        return { status: "preparing" };
      }
      filePrepareStages.delete(cacheKey);
      if (st.state === "error") {
        await finishMediaJobQuiet(ctx, stage.jobId);
        return {
          status: "api_error",
          message: st.message ?? "Proses media gagal di server.",
        };
      }
      if (st.state === "missing") {
        return {
          status: "api_error",
          message: "Tugas penyiapan video hilang di server. Coba lagi.",
        };
      }
      // done: read the output back and store it — a few chunk calls,
      // comfortably inside one request.
      const bytes = await readMediaJobOutput(ctx, stage.jobId, st.outputBytes);
      await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
      await finishMediaJobQuiet(ctx, stage.jobId);
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }

    const fetched = await fetchMediaBytes(
      sourceUrl,
      90000,
      MEDIA_FILE_MAX_BYTES,
    );
    const sniff = sniffMp4(fetched.bytes);
    const needsDecrypt = sniff.encrypted && contentKey !== null;
    // Plain (unencrypted) HEVC files are transcoded too. An encrypted
    // file WITHOUT a provider key cannot be prepared at all — it is
    // stored as-is, exactly as before this pipeline existed.
    const needsTranscode =
      !sniff.encrypted && (sniff.format === "hvc1" || sniff.format === "hev1");
    if (!needsDecrypt && !needsTranscode) {
      await ctx.blobs.put(cacheKey, fetched.bytes, {
        contentType: fetched.contentType || "video/mp4",
      });
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }
    const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
    try {
      for (let off = 0; off < fetched.bytes.length; off += MEDIA_JOB_CHUNK_BYTES) {
        const end = Math.min(off + MEDIA_JOB_CHUNK_BYTES, fetched.bytes.length);
        const res = await ctx.executePrivileged(Privileged.mediaJobAppend, {
          jobId,
          chunkBase64: bytesToBase64(fetched.bytes.subarray(off, end)),
        });
        if (res.received !== end) {
          throw new Error("Server media menerima berkas tidak lengkap.");
        }
      }
      const proc = await ctx.executePrivileged(
        Privileged.mediaJobProcessStart,
        {
          jobId,
          keyHex: needsDecrypt ? contentKey : null,
          expectedBytes: fetched.bytes.length,
        },
      );
      if (proc.state === "done") {
        const bytes = await readMediaJobOutput(ctx, jobId, proc.outputBytes);
        await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
        await finishMediaJobQuiet(ctx, jobId);
        return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
      }
      filePrepareStages.set(cacheKey, { jobId, startedAt: Date.now() });
      return { status: "preparing" };
    } catch (e) {
      await finishMediaJobQuiet(ctx, jobId);
      throw e;
    }
  } catch (e) {
    return {
      status: "api_error",
      message:
        e instanceof Error
          ? e.message
          : "Server tidak bisa menyiapkan file video. Coba lagi sebentar.",
    };
  }
}

// Prepares an H.264 file from an HLS playlist the viewer's browser
// cannot decode (iDrama HEVC renditions for a non-HEVC browser).
// The host's ffmpeg ingests the signed playlist itself — segments
// and the AES-128 key included — via mediaJobPlaylistStart, so this
// machine only starts the job once and then polls it, exactly like
// advanceFilePrepare's transcode stage. The cache key derives from
// the session's stable hlsPrepareKey (provider title + rendition),
// never from the signed URL, which rotates on every fetch; a title
// prepared once is served from blob storage for every later viewer.
async function advanceHlsTranscodePrepare(
  ctx: Ctx,
  session: MediaSession,
): Promise<PrepareOutcome> {
  const cacheKey = `media-files/v4/${await sha256Hex(session.hlsPrepareKey ?? session.streamUrl)}`;
  const head = await ctx.blobs.head(cacheKey);
  if (head) return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  const stage = filePrepareStages.get(cacheKey);
  try {
    if (stage) {
      const st = await ctx.executePrivileged(Privileged.mediaJobStatus, {
        jobId: stage.jobId,
      });
      if (st.state === "running") {
        if (Date.now() - stage.startedAt > FILE_PREPARE_STALE_MS) {
          filePrepareStages.delete(cacheKey);
          await finishMediaJobQuiet(ctx, stage.jobId);
          return {
            status: "api_error",
            message: "Penyiapan video terhenti di server. Coba lagi.",
          };
        }
        return { status: "preparing" };
      }
      filePrepareStages.delete(cacheKey);
      if (st.state === "error") {
        await finishMediaJobQuiet(ctx, stage.jobId);
        return {
          status: "api_error",
          message: st.message ?? "Proses media gagal di server.",
        };
      }
      if (st.state === "missing") {
        return {
          status: "api_error",
          message: "Tugas penyiapan video hilang di server. Coba lagi.",
        };
      }
      const bytes = await readMediaJobOutput(ctx, stage.jobId, st.outputBytes);
      await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp4" });
      await finishMediaJobQuiet(ctx, stage.jobId);
      return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
    }
    const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
    try {
      await ctx.executePrivileged(Privileged.mediaJobPlaylistStart, {
        jobId,
        playlistUrl: session.streamUrl,
      });
    } catch (e) {
      await finishMediaJobQuiet(ctx, jobId);
      throw e;
    }
    filePrepareStages.set(cacheKey, { jobId, startedAt: Date.now() });
    return { status: "preparing" };
  } catch (e) {
    return {
      status: "api_error",
      message:
        e instanceof Error
          ? e.message
          : "Server tidak bisa menyiapkan file video. Coba lagi sebentar.",
    };
  }
}

// (Some providers' files cannot be played by a phone browser as
// served: Melolo's MP4s are CENC-encrypted — the play response carries
// the content key — AND HEVC-encoded, and any plain HEVC MP4 has the
// same decode problem in Android Chrome/WebView. advanceFilePrepare
// above routes those through the host job pipeline and stores only
// the prepared H.264 file; plain H.264 files are stored byte-for-byte.
// The cache key carries the v3 prefix: copies stored by earlier
// pipelines may be unplayable and must never be served again.)

// Resolves the ordered byte parts of an HLS episode download —
// highest-bandwidth variant of the master playlist, the EXT-X-MAP init
// segment first, then every media segment in playlist order. The parts
// are concatenated verbatim into the downloadable .ts file.
async function resolveHlsDownloadParts(
  session: MediaSession,
): Promise<string[]> {
  const fetchText = async (url: string): Promise<string> => {
    const p = await fetchMediaBytes(url, 20000, PROXY_MAX_BYTES);
    return new TextDecoder().decode(p.bytes);
  };
  let mediaUrl = session.streamUrl;
  let mediaText = await fetchText(mediaUrl);
  if (mediaText.includes("#EXT-X-STREAM-INF")) {
    // Master playlist: pick the highest-bandwidth variant (the same
    // rule the old in-browser download used).
    const lines = mediaText.split("\n");
    let bestBandwidth = -1;
    let bestUrl: string | null = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (!line.startsWith("#EXT-X-STREAM-INF")) continue;
      const bw = Number(/BANDWIDTH=(\d+)/.exec(line)?.[1] ?? 0);
      const uri = (lines[i + 1] ?? "").trim();
      if (uri && !uri.startsWith("#") && bw > bestBandwidth) {
        bestBandwidth = bw;
        bestUrl = new URL(uri, mediaUrl).toString();
      }
    }
    if (!bestUrl) throw new Error("Varian video tidak ditemukan di playlist.");
    mediaUrl = bestUrl;
    mediaText = await fetchText(mediaUrl);
  }
  if (mediaText.includes("#EXT-X-KEY")) {
    // AES-128-encrypted playlist (iDrama's hot titles): concatenating
    // the segments would produce an unplayable file — the key only
    // ever lives in the playlist the player reads. Refuse honestly
    // instead of assembling garbage; playback itself is unaffected
    // (hls.js decrypts natively through the media proxy).
    throw new Error(
      "Stream ini terenkripsi (AES-128), jadi file rakitannya tidak akan bisa diputar — unduhan tidak disediakan untuk stream ini. Tonton langsung di pemutar.",
    );
  }
  const segments: string[] = [];
  let initUri: string | null = null;
  for (const rawLine of mediaText.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("#EXT-X-MAP:")) {
      initUri = /URI="([^"]+)"/.exec(line)?.[1] ?? null;
    } else if (line !== "" && !line.startsWith("#")) {
      segments.push(line);
    }
  }
  if (segments.length === 0) throw new Error("Segmen video tidak ditemukan.");
  if (segments.length > HLS_DOWNLOAD_MAX_PARTS) {
    throw new Error("Episode ini terlalu besar untuk diunduh.");
  }
  const parts = segments.map((p) => new URL(p, mediaUrl).toString());
  if (initUri) parts.unshift(new URL(initUri, mediaUrl).toString());
  return parts;
}

type HlsDownloadStage = {
  jobId: string;
  partUrls: string[];
  nextIndex: number;
  appendedBytes: number;
  startedAt: number;
};
const hlsDownloadStages = new Map<string, HlsDownloadStage>();
const HLS_DOWNLOAD_MAX_PARTS = 600;
const HLS_DOWNLOAD_SLICE_MS = 12000;
const HLS_DOWNLOAD_STALE_MS = 10 * 60 * 1000;

// Assembles a whole HLS episode into one downloadable .ts file in blob
// storage — bounded-slice, exactly like advanceFilePrepare. The old
// implementation fetched every segment and stored the file inside ONE
// action call; an episode with dozens of segments (a FlexTV episode
// has 47) over a phone-grade provider connection outlives the daemon's
// 30 s request budget, the call was killed before blobs.put, and the
// download simply failed — every time, for every HLS provider. Now
// each call appends as many segments as fit in its slice to a host-side
// media job (the appended bytes persist on the host between calls) and
// answers "preparing"; the call that appends the last segment finalizes
// the job, reads the assembled file back, and stores it. The blob
// cache key is unchanged, so downloads assembled by the old code stay
// valid.
async function advanceHlsDownload(
  ctx: Ctx,
  session: MediaSession,
): Promise<PrepareOutcome> {
  const cacheKey = `media-downloads/${await sha256Hex(session.streamUrl)}.ts`;
  const head = await ctx.blobs.head(cacheKey);
  if (head) return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  let stage = hlsDownloadStages.get(cacheKey);
  try {
    if (stage && Date.now() - stage.startedAt > HLS_DOWNLOAD_STALE_MS) {
      hlsDownloadStages.delete(cacheKey);
      await finishMediaJobQuiet(ctx, stage.jobId);
      return {
        status: "api_error",
        message: "Penyiapan unduhan terhenti di server. Coba lagi.",
      };
    }
    if (!stage) {
      const partUrls = await resolveHlsDownloadParts(session);
      const { jobId } = await ctx.executePrivileged(Privileged.mediaJobStart, {});
      stage = { jobId, partUrls, nextIndex: 0, appendedBytes: 0, startedAt: Date.now() };
      hlsDownloadStages.set(cacheKey, stage);
    }
    const deadline = Date.now() + HLS_DOWNLOAD_SLICE_MS;
    while (stage.nextIndex < stage.partUrls.length) {
      const url = stage.partUrls[stage.nextIndex];
      if (url === undefined) break;
      const part = await fetchMediaBytes(url, 20000, PROXY_MAX_BYTES);
      for (let off = 0; off < part.bytes.length; off += MEDIA_JOB_CHUNK_BYTES) {
        const end = Math.min(off + MEDIA_JOB_CHUNK_BYTES, part.bytes.length);
        const res = await ctx.executePrivileged(Privileged.mediaJobAppend, {
          jobId: stage.jobId,
          chunkBase64: bytesToBase64(part.bytes.subarray(off, end)),
        });
        if (res.received !== stage.appendedBytes + end) {
          throw new Error("Server media menerima segmen tidak lengkap.");
        }
      }
      stage.appendedBytes += part.bytes.length;
      stage.nextIndex += 1;
      if (
        stage.nextIndex < stage.partUrls.length &&
        Date.now() > deadline
      ) {
        return { status: "preparing" };
      }
    }
    const fin = await ctx.executePrivileged(Privileged.mediaJobFinalizeCopy, {
      jobId: stage.jobId,
    });
    if (fin.outputBytes !== stage.appendedBytes) {
      throw new Error("Hasil rakitan unduhan tidak lengkap.");
    }
    const bytes = await readMediaJobOutput(ctx, stage.jobId, fin.outputBytes);
    await ctx.blobs.put(cacheKey, bytes, { contentType: "video/mp2t" });
    hlsDownloadStages.delete(cacheKey);
    await finishMediaJobQuiet(ctx, stage.jobId);
    return { status: "ok", fileUrl: await ctx.blobs.getUrl(cacheKey) };
  } catch (e) {
    if (stage) {
      hlsDownloadStages.delete(cacheKey);
      await finishMediaJobQuiet(ctx, stage.jobId);
    }
    return {
      status: "api_error",
      message:
        e instanceof Error
          ? e.message
          : "Server tidak bisa menyiapkan unduhan. Coba lagi sebentar.",
    };
  }
}

// For browsers that can only play HLS natively (no MSE, so no hls.js and
// no proxy loader): copies every segment of the stream into blob storage
// and stores a rewritten playlist that points at those copies, so even
// native playback only ever loads URLs on this site's own origin.
//
// Bounded-slice like advanceFilePrepare: copying a whole episode can
// outlast one action request's 30 s budget, so each call works only
// until its slice deadline and then returns null ("not finished");
// every segment already copied stays in blob storage, so the next
// call resumes where this one stopped. Returns the playlist URL once
// the rewritten playlist itself is stored.
async function buildNativePlaylist(
  ctx: Ctx,
  session: MediaSession,
): Promise<string | null> {
  const cacheKey = `proxy-hls/${await sha256Hex(`playlist:${session.id}:${session.streamUrl}`)}`;
  const existing = await ctx.blobs.head(cacheKey);
  if (existing) return ctx.blobs.getUrl(cacheKey);
  const deadline = Date.now() + 12000;

  // Blob URLs come back relative to the page ("./blobs/<key>"). Inside a
  // playlist — itself served from "./blobs/<key>" — that string would
  // resolve one directory too deep, so playlist entries use just the
  // final path segment, which resolves correctly against the playlist's
  // own location. Absolute URLs pass through untouched.
  const playlistRef = (u: string): string =>
    u.startsWith("./blobs/") ? u.slice("./blobs/".length) : u;

  // Null = this segment still needs copying but the slice is over;
  // the caller treats the whole playlist as not finished yet.
  const storeSegment = async (url: string): Promise<string | null> => {
    const key = `proxy-hls/${await sha256Hex(url)}`;
    const head = await ctx.blobs.head(key);
    if (!head) {
      if (Date.now() > deadline) return null;
      const seg = await fetchMediaBytes(url, 30000, PROXY_MAX_BYTES);
      await ctx.blobs.put(key, seg.bytes, {
        contentType: seg.contentType || "video/mp2t",
      });
    }
    return playlistRef(await ctx.blobs.getUrl(key));
  };

  let segmentCount = 0;
  const rewriteMediaPlaylist = async (
    playlistUrl: string,
  ): Promise<string | null> => {
    const res = await fetchMediaBytes(playlistUrl, 20000, PROXY_MAX_BYTES);
    const lines = new TextDecoder().decode(res.bytes).split("\n");
    const jobs: { index: number; url: string }[] = [];
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line) return;
      if (line.startsWith("#")) {
        if (line.startsWith("#EXT-X-MAP") || line.startsWith("#EXT-X-KEY")) {
          const m = /URI="([^"]+)"/.exec(line);
          if (m?.[1]) {
            jobs.push({ index: i, url: new URL(m[1], playlistUrl).toString() });
          }
        }
      } else {
        jobs.push({ index: i, url: new URL(line, playlistUrl).toString() });
      }
    });
    segmentCount += jobs.length;
    if (segmentCount > 1500) {
      throw new Error("Episode ini terlalu besar untuk disiapkan.");
    }
    const stored = new Map<number, string>();
    for (let i = 0; i < jobs.length; i += 6) {
      const batch = jobs.slice(i, i + 6);
      const urls = await Promise.all(batch.map((j) => storeSegment(j.url)));
      let deferred = false;
      batch.forEach((j, k) => {
        const u = urls[k];
        if (u == null) deferred = true;
        else stored.set(j.index, u);
      });
      if (deferred) return null;
    }
    return lines
      .map((raw, i) => {
        const replacement = stored.get(i);
        if (replacement === undefined) return raw;
        if (raw.trim().startsWith("#")) {
          return raw.replace(/URI="[^"]+"/, `URI="${replacement}"`);
        }
        return replacement;
      })
      .join("\n");
  };

  const storePlaylist = async (
    kind: string,
    url: string,
  ): Promise<string | null> => {
    const key = `proxy-hls/${await sha256Hex(`${kind}:${url}`)}`;
    const existingSub = await ctx.blobs.head(key);
    if (existingSub) return playlistRef(await ctx.blobs.getUrl(key));
    const text = await rewriteMediaPlaylist(url);
    if (text === null) return null;
    await ctx.blobs.put(key, text, {
      contentType: "application/vnd.apple.mpegurl",
    });
    return playlistRef(await ctx.blobs.getUrl(key));
  };

  const master = await fetchMediaBytes(session.streamUrl, 20000, PROXY_MAX_BYTES);
  const masterText = new TextDecoder().decode(master.bytes);
  let finalText: string | null;
  if (masterText.includes("#EXT-X-STREAM-INF")) {
    const lines = masterText.split("\n");
    const replacements = new Map<number, string>();
    const pending: Promise<void>[] = [];
    let deferred = false;
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (line.startsWith("#EXT-X-MEDIA:") && line.includes("URI=")) {
        const m = /URI="([^"]+)"/.exec(line);
        if (m?.[1]) {
          const abs = new URL(m[1], session.streamUrl).toString();
          pending.push(
            storePlaylist("media", abs).then((u) => {
              if (u === null) deferred = true;
              else replacements.set(i, u);
            }),
          );
        }
      }
    });
    for (let i = 0; i < lines.length; i++) {
      if (!(lines[i] ?? "").trim().startsWith("#EXT-X-STREAM-INF")) continue;
      for (let j = i + 1; j < lines.length; j++) {
        const l = (lines[j] ?? "").trim();
        if (!l) continue;
        if (l.startsWith("#")) break;
        const abs = new URL(l, session.streamUrl).toString();
        pending.push(
          storePlaylist("variant", abs).then((u) => {
            if (u === null) deferred = true;
            else replacements.set(j, u);
          }),
        );
        break;
      }
    }
    await Promise.all(pending);
    if (deferred) return null;
    finalText = lines
      .map((raw, i) => {
        const r = replacements.get(i);
        if (r === undefined) return raw;
        if (raw.trim().startsWith("#")) {
          return raw.replace(/URI="[^"]+"/, `URI="${r}"`);
        }
        return r;
      })
      .join("\n");
  } else {
    finalText = await rewriteMediaPlaylist(session.streamUrl);
  }
  if (finalText === null) return null;
  await ctx.blobs.put(cacheKey, finalText, {
    contentType: "application/vnd.apple.mpegurl",
  });
  return ctx.blobs.getUrl(cacheKey);
}

// ---------------------------------------------------------------------------
// Catalog cache (catalog_cache table)
// ---------------------------------------------------------------------------

// Successful catalog responses are reused for 15 minutes; after that they
// are still kept as the stale fallback ("data terakhir") until a live fetch
// succeeds again, so a provider outage never blanks a page that once
// loaded.
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;

async function readCatalogCache<T>(
  ctx: Ctx,
  key: string,
): Promise<{ data: T; at: number } | null> {
  try {
    const db = ctx.db<typeof schema>();
    const rows = await db
      .select()
      .from(schema.catalogCache)
      .where(eq(schema.catalogCache.key, key))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const data = JSON.parse(row.payload) as T;
    if (!data || typeof data !== "object") return null;
    return { data, at: row.updatedAt };
  } catch {
    return null;
  }
}

async function writeCatalogCache(
  ctx: Ctx,
  key: string,
  payload: unknown,
): Promise<void> {
  try {
    const db = ctx.db<typeof schema>();
    const at = Date.now();
    await db
      .insert(schema.catalogCache)
      .values({ key, payload: JSON.stringify(payload), updatedAt: at })
      .onConflictDoUpdate({
        target: schema.catalogCache.key,
        set: { payload: JSON.stringify(payload), updatedAt: at },
      });
  } catch {
    // A cache write failure must never fail the request itself.
  }
}

async function clearCatalogCache(ctx: Ctx): Promise<void> {
  try {
    const db = ctx.db<typeof schema>();
    await db.delete(schema.catalogCache);
  } catch {
    // best effort; stale entries are keyed to the old key's catalog anyway
  }
  directoryCache = null;
}

// Runs one catalog read through the server cache:
// - fresh entry (< TTL) and no forceRefresh → served from cache, the
//   provider is not called at all;
// - otherwise the live fetch runs; a success replaces the cache entry;
// - a failed live fetch falls back to the stored copy however old, marked
//   stale ("data terakhir"); the live error is only returned when nothing
//   was ever cached for this key.
async function withCatalogCache<T extends { status: string }>(
  ctx: Ctx,
  key: string,
  forceRefresh: boolean,
  live: () => Promise<T>,
): Promise<T & { stale: boolean; cachedAt: number | null }> {
  const hit = await readCatalogCache<T>(ctx, key);
  if (
    !forceRefresh &&
    hit &&
    hit.data.status === "ok" &&
    Date.now() - hit.at < CATALOG_CACHE_TTL_MS
  ) {
    return { ...hit.data, stale: false, cachedAt: hit.at };
  }
  const result = await live();
  if (result.status === "ok") {
    const at = Date.now();
    await writeCatalogCache(ctx, key, result);
    return { ...result, stale: false, cachedAt: at };
  }
  if (hit && hit.data.status === "ok") {
    return { ...hit.data, stale: true, cachedAt: hit.at };
  }
  return { ...result, stale: false, cachedAt: null };
}

// ---------------------------------------------------------------------------
// PineDrama full-catalog walk
// ---------------------------------------------------------------------------
//
// PineDrama's /home feed is a shuffled recommendation window: pages
// repeat each other, has_more never turns false, and only ~45 unique
// titles are reachable through it. The provider's REAL catalog is its
// genre categories: /category lists 12 genre categories (scene=3) and
// /category?id=… pages each one (19/page) ending honestly with
// has_more=false — 2,412 unique titles in total (verified live
// 2026-12-06). Walking all ~141 category pages takes minutes, far past
// one action call, so the walk is persistent: its state (categories,
// cursor, every title collected so far, deduped) lives in the catalog
// cache, and each browseCatalog call advances it by a bounded slice of
// provider fetches (~9s), then answers from the stored list.
//
// The answer for client page N is a 48-title window starting at
// (N-1)*24: consecutive windows overlap by half, and the stored list
// only ever grows by appends, so a window that came back short (slice
// budget spent) is re-covered by the next page's window — no title can
// be skipped. hasMore stays true until the walk is done AND the window
// reaches the end of the stored list; totalCount is the deduped union
// size once the walk completes.

type PineWalkState = {
  v: 1;
  catIds: string[];
  catIdx: number;
  pageInCat: number;
  items: DramaItem[];
  done: boolean;
  finishedAt: number | null;
};

const PINE_WALK_KEY = "walk:pinedrama";
const PINE_PAGE = 24;
const PINE_WINDOW = 48;
const PINE_SLICE_MS = 9000;

async function pinedramaBrowseCatalog(
  ctx: Ctx,
  r: Resolved,
  page: number,
): Promise<BrowsePayload & { stale: boolean; cachedAt: number | null }> {
  const slug = r.info.slug;
  const errPayload = (result: ApiResult) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [] as DramaItem[],
      hasMore: false,
      totalCount: null,
      stale: false,
      cachedAt: null,
    };
  };

  let state: PineWalkState | null = null;
  const stored = await readCatalogCache<PineWalkState>(ctx, PINE_WALK_KEY);
  if (stored && stored.data && stored.data.v === 1) {
    state = stored.data;
    // A finished walk older than the catalog TTL is restarted so new
    // titles eventually appear; an unfinished walk always resumes.
    if (
      state.done &&
      state.finishedAt != null &&
      Date.now() - state.finishedAt > CATALOG_CACHE_TTL_MS
    ) {
      state = null;
    }
  }

  if (!state) {
    const cats = await buzzFetch(ctx, r.base, `/category?lang=id`, "code", {
      timeoutMs: 8000,
      maxRetries: 0,
    });
    if (!cats.ok) return errPayload(cats);
    const rec = asRecord(cats.data);
    const catList = rec && Array.isArray(rec.categories) ? rec.categories : [];
    const catIds: string[] = [];
    for (const c of catList) {
      const cr = asRecord(c);
      if (!cr) continue;
      // scene 3 = the genre categories; scene 1 ("Semua") answers an
      // empty list and scene 2 is the trending window again.
      if (toNumber(cr.scene) !== 3) continue;
      const id = typeof cr.category_id === "string" ? cr.category_id : null;
      if (id) catIds.push(id);
    }
    if (catIds.length === 0) {
      return errPayload({
        ok: false,
        kind: "api_error",
        message: "PineDrama tidak mengembalikan daftar kategori katalog.",
      });
    }
    state = {
      v: 1,
      catIds,
      catIdx: 0,
      pageInCat: 1,
      items: [],
      done: false,
      finishedAt: null,
    };
  }

  // Advance the walk until this page's window is covered, the walk is
  // done, or the slice budget runs out — whichever comes first. The
  // cursor only moves past a category page after that page's titles are
  // committed to the state, so a failed fetch loses nothing.
  const target = (page - 1) * PINE_PAGE + PINE_WINDOW;
  const deadline = Date.now() + PINE_SLICE_MS;
  let lastError: ApiResult | null = null;
  const seen = new Set(state.items.map((i) => i.id));
  while (!state.done && state.items.length < target && Date.now() < deadline) {
    const catId = state.catIds[state.catIdx];
    if (catId == null) {
      state.done = true;
      state.finishedAt = Date.now();
      break;
    }
    const result = await buzzFetch(
      ctx,
      r.base,
      `/category?id=${encodeURIComponent(catId)}&count=20&page=${state.pageInCat}&lang=id`,
      "code",
      { timeoutMs: 8000, maxRetries: 0 },
    );
    if (!result.ok) {
      lastError = result;
      break;
    }
    const pageItems = toDramaList(result.data, slug);
    for (const item of pageItems) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        state.items.push(item);
      }
    }
    const rec = asRecord(result.data);
    const hasMore = rec != null && rec.has_more === true;
    if (hasMore && pageItems.length > 0) {
      state.pageInCat += 1;
    } else {
      state.catIdx += 1;
      state.pageInCat = 1;
      if (state.catIdx >= state.catIds.length) {
        state.done = true;
        state.finishedAt = Date.now();
      }
    }
  }
  await writeCatalogCache(ctx, PINE_WALK_KEY, state);

  if (state.items.length === 0 && lastError) {
    return errPayload(lastError);
  }
  const start = (page - 1) * PINE_PAGE;
  const items = state.items.slice(start, start + PINE_WINDOW);
  return {
    status: "ok" as const,
    message: null,
    items,
    hasMore: !state.done || state.items.length > start + PINE_WINDOW,
    totalCount: state.done ? state.items.length : null,
    stale: false,
    cachedAt: state.finishedAt,
  };
}

// ---------------------------------------------------------------------------
// iDrama full-catalog walk
// ---------------------------------------------------------------------------
//
// iDrama's catalog is a tree: /home lists navigation channels, each
// /tab/:channel lists sections, and each /section/:id pages 10 titles
// at a time behind has_more/next_cursor (its total_page field grows
// every page and cannot be trusted). Walking the whole tree takes
// many calls, so — like PineDrama's category walk — the walk is
// persistent: state lives in the catalog cache, each browseCatalog
// call advances it by a bounded slice (~9s), and page N answers a
// 48-title window starting at (N-1)*24 over the growing stored list.
// Every record the walk passes is stashed for detail/play synthesis.
// totalCount stays null: the channels are curated navigation, so the
// walk's union is never claimed as the provider's global total.

type IddramaWalkState = {
  v: 1;
  channels: { key: string; title: string }[] | null;
  channelIdx: number;
  sections: { id: string; title: string }[] | null;
  sectionIdx: number;
  pageInSection: number;
  items: DramaItem[];
  done: boolean;
  finishedAt: number | null;
};

const IDRAMA_WALK_KEY = "walk:idrama";
const IDRAMA_PAGE = 24;
const IDRAMA_WINDOW = 48;
const IDRAMA_SLICE_MS = 9000;

async function idramaBrowseCatalog(
  ctx: Ctx,
  r: Resolved,
  page: number,
): Promise<BrowsePayload & { stale: boolean; cachedAt: number | null }> {
  const slug = r.info.slug;
  const errPayload = (result: ApiResult) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [] as DramaItem[],
      hasMore: false,
      totalCount: null,
      stale: false,
      cachedAt: null,
    };
  };
  const walkOpts: BuzzFetchOptions = { timeoutMs: 8000, maxRetries: 0 };

  let state: IddramaWalkState | null = null;
  const stored = await readCatalogCache<IddramaWalkState>(ctx, IDRAMA_WALK_KEY);
  if (stored && stored.data && stored.data.v === 1) {
    state = stored.data;
    if (
      state.done &&
      state.finishedAt != null &&
      Date.now() - state.finishedAt > CATALOG_CACHE_TTL_MS
    ) {
      state = null;
    }
  }
  if (!state) {
    state = {
      v: 1,
      channels: null,
      channelIdx: 0,
      sections: null,
      sectionIdx: 0,
      pageInSection: 1,
      items: [],
      done: false,
      finishedAt: null,
    };
  }

  const target = (page - 1) * IDRAMA_PAGE + IDRAMA_WINDOW;
  const deadline = Date.now() + IDRAMA_SLICE_MS;
  let lastError: ApiResult | null = null;
  const seen = new Set(state.items.map((i) => i.id));
  const finishChannel = () => {
    state!.channelIdx += 1;
    state!.sections = null;
    state!.sectionIdx = 0;
    state!.pageInSection = 1;
    if (state!.channels && state!.channelIdx >= state!.channels.length) {
      state!.done = true;
      state!.finishedAt = Date.now();
    }
  };

  while (!state.done && state.items.length < target && Date.now() < deadline) {
    if (state.channels == null) {
      const home = await idramaFetch(ctx, r, `/home?lang=id`, walkOpts);
      if (!home.ok) {
        lastError = home;
        break;
      }
      const navList = asRecord(home.data)?.list;
      const channels: { key: string; title: string }[] = [];
      if (Array.isArray(navList)) {
        for (const entry of navList) {
          const e = asRecord(entry);
          if (!e) continue;
          const subs = Array.isArray(e.sub_navs) ? e.sub_navs : [];
          if (subs.length > 0) {
            for (const s of subs) {
              const sr = asRecord(s);
              if (sr && typeof sr.key === "string" && sr.key !== "") {
                channels.push({
                  key: sr.key,
                  title: typeof sr.title === "string" ? sr.title : "",
                });
              }
            }
          } else if (typeof e.key === "string" && e.key.startsWith("channel_")) {
            channels.push({
              key: e.key,
              title: typeof e.title === "string" ? e.title : "",
            });
          }
        }
      }
      state.channels = channels;
      if (channels.length === 0) {
        state.done = true;
        state.finishedAt = Date.now();
        break;
      }
      continue;
    }
    const channel = state.channels[state.channelIdx];
    if (!channel) {
      state.done = true;
      state.finishedAt = Date.now();
      break;
    }
    if (state.sections == null) {
      const tab = await idramaFetch(
        ctx,
        r,
        `/tab/${encodeURIComponent(channel.key)}?lang=id`,
        walkOpts,
      );
      if (!tab.ok) {
        lastError = tab;
        break;
      }
      await stashIdramaRecords(ctx, tab.data);
      const sections: { id: string; title: string }[] = [];
      if (Array.isArray(tab.data)) {
        for (const el of tab.data) {
          const sr = asRecord(el);
          if (sr && typeof sr.id === "string" && sr.id !== "") {
            sections.push({
              id: sr.id,
              title: typeof sr.title === "string" ? sr.title : "",
            });
          }
        }
      }
      state.sections = sections;
      state.sectionIdx = 0;
      state.pageInSection = 1;
      if (sections.length === 0) finishChannel();
      continue;
    }
    const section = state.sections[state.sectionIdx];
    if (!section) {
      finishChannel();
      continue;
    }
    const result = await idramaFetch(
      ctx,
      r,
      `/section/${encodeURIComponent(section.id)}?lang=id&page=${state.pageInSection}`,
      walkOpts,
    );
    if (!result.ok) {
      lastError = result;
      break;
    }
    await stashIdramaRecords(ctx, result.data);
    const rec = asRecord(result.data);
    const plays = rec && Array.isArray(rec.short_plays) ? rec.short_plays : [];
    const pageItems = toDramaList(plays, slug);
    for (const item of pageItems) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        state.items.push(item);
      }
    }
    const hasMore = rec != null && rec.has_more === true;
    if (hasMore && pageItems.length > 0) {
      state.pageInSection += 1;
    } else {
      state.sectionIdx += 1;
      state.pageInSection = 1;
      if (state.sectionIdx >= state.sections.length) finishChannel();
    }
    // Pace the walk: iDrama's security check escalates under bursts
    // of rapid calls, so consecutive section fetches keep a small
    // gap — steady progress beats a fast slice that trips the check
    // and stalls on retries.
    if (!state.done && state.items.length < target) {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
  await writeCatalogCache(ctx, IDRAMA_WALK_KEY, state);

  if (state.items.length === 0 && lastError) {
    return errPayload(lastError);
  }
  const start = (page - 1) * IDRAMA_PAGE;
  const items = state.items.slice(start, start + IDRAMA_WINDOW);
  return {
    status: "ok" as const,
    message: null,
    items,
    hasMore: !state.done || state.items.length > start + IDRAMA_WINDOW,
    totalCount: null,
    stale: false,
    cachedAt: state.finishedAt,
  };
}

// The home screen's fast first paint: ONE call per provider (its trending
// or popular list) instead of the full multi-section feed, so posters can
// render while the rest of the feed is still loading.
async function fetchHighlightsLive(
  ctx: Ctx,
  provider: string,
): Promise<ListPayload> {
  const r = await resolveAdapter(ctx, provider);
  if ("error" in r) {
    return { status: "api_error", message: r.error, items: [], hasMore: false };
  }
  const slug = r.info.slug;
  let result: ApiResult;
  switch (r.family) {
    case "shortmax":
      result = await buzzFetch(ctx, r.base, `/api/v1/popular?lang=id&page=1`, "code");
      break;
    case "goodshort":
      result = await buzzFetch(
        ctx,
        r.base,
        `/home?lang=in&channel=-1&page=1&size=24`,
        "code",
      );
      break;
    case "netshort":
      result = await buzzFetch(ctx, r.base, `/api/home/1?lang=in`, "both");
      break;
    case "dramawave":
      result = await buzzFetch(ctx, r.base, `/api/home?lang=in`, "both");
      break;
    case "reelshort":
      result = await buzzFetch(ctx, r.base, `/trending?lang=in`, "both");
      break;
    case "flextv":
      result = await buzzFetch(ctx, r.base, `/api/drama/popular`, "both");
      break;
    case "pinedrama":
      // PineDrama trending = /home with scene=2.
      result = await buzzFetch(
        ctx,
        r.base,
        `/home?scene=2&count=15&page=1&lang=id`,
        "code",
      );
      break;
    case "melolo":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/home?lang=id&offset=0`,
        "code",
      );
      break;
    case "idrama": {
      // iDrama highlights = the hot list of its /hot payload.
      const hot = await idramaFetch(ctx, r, `/hot?lang=id`);
      if (hot.ok) {
        await stashIdramaRecords(ctx, hot.data);
        const rec = asRecord(hot.data);
        const items = rec ? toDramaList(rec.hot_drama_list, slug) : [];
        if (items.length > 0) {
          return { status: "ok", message: null, items, hasMore: false };
        }
        result = {
          ok: false,
          kind: "api_error",
          message: `${r.info.name} tidak mengembalikan data drama saat ini.`,
        };
      } else {
        result = hot;
      }
      break;
    }
    case "starshort":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/starshort/content/trending?locale=id`,
        "code",
      );
      break;
    case "freereels":
      // /foryou intermittently answers items:null; /popular is steady.
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/freereels/popular?page=1&lang=id`,
        "both",
      );
      break;
    case "fundrama":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/fundrama/dramas?lang=id&page=1&limit=20`,
        "code",
      );
      break;
    case "microdrama":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/microdrama/list?lang=id&page=1&limit=20`,
        "code",
      );
      break;
    case "dotdrama":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/drama/list?lang=id&page=1&limit=18`,
        "both",
      );
      break;
    case "rapidtv":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/drama/list?lang=id&page=1&limit=18`,
        "both",
      );
      break;
    case "dramabite":
      result = await buzzFetch(
        ctx,
        r.base,
        `/module?page=1&lang=id`,
        "both",
      );
      break;
    case "cubetv": {
      // CubeTV home is sectioned ({rows: [{videos}]}); flatten the rows
      // into one item list for the highlights rail.
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/home?lang=id&page=1`,
        "both",
      );
      if (result.ok) {
        const items = cubetvRowItems(result.data, slug);
        return {
          status: "ok",
          message: null,
          items,
          hasMore: false,
        };
      }
      break;
    }
    case "flareflow":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/trending?lang=id`,
        "code",
      );
      break;
    case "serialplus":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/home?lang=id&page=1`,
        "code",
      );
      break;
    case "shortswave":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/home?page=1&lang=id`,
        "code",
      );
      break;
    case "reelife":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/v1/home?page=1&lang=id`,
        "both",
      );
      break;
    case "topdrama":
      result = await buzzFetch(
        ctx,
        r.base,
        `/dramas?page=1&size=20&lang=id`,
        "xtoken",
      );
      break;
    case "zebrashort":
      // ZebraShort's own docs (root page of its host) document the same
      // /dramas layout as TopDrama, x-token header auth.
      result = await buzzFetch(
        ctx,
        r.base,
        `/dramas/top?pagesize=20`,
        "xtoken",
      );
      break;
    case "velolo":
      // Velolo's docs (velolo.goodbos.online/api.html) document root
      // endpoints: /hot, /new, /home, /search, /drama/:id.
      result = await buzzFetch(ctx, r.base, `/hot?lang=id`, "both");
      break;
    case "vigloo":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/dramas?limit=20&offset=0&lang=id`,
        "xtoken",
      );
      break;
    case "flickreels":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/home?lang=en&page=1`,
        "both",
      );
      break;
    case "reelbuzz":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/dramas?offset=0&limit=20`,
        "code",
      );
      break;
    case "happyshort":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/hs/home?page=1&size=20&lang=id`,
        "both",
      );
      break;
    case "stardusttv":
      result = await buzzFetch(
        ctx,
        r.base,
        `/video/hot-list?page=1&page_size=20&lang=id_ID`,
        "both",
      );
      break;
    case "storyreel":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/v1/home?lang=id&tab=1`,
        "both",
      );
      break;
    case "moboreels":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/v1/series?lang=id`,
        "code",
      );
      break;
    case "raptdrama":
      result = await buzzFetch(
        ctx,
        r.base,
        `/api/raptdrama/trending`,
        "both",
      );
      break;
    default:
      result = await uniformFetch(ctx, r, "trending", {});
      break;
  }
  if (!result.ok) {
    const err = errOf(result);
    return { status: err.kind, message: err.message, items: [], hasMore: false };
  }
  const items = toDramaList(result.data, slug);
  if (items.length === 0) {
    return {
      status: "api_error",
      message: `${r.info.name} tidak mengembalikan data drama saat ini.`,
      items: [],
      hasMore: false,
    };
  }
  return { status: "ok", message: null, items, hasMore: false };
}

// Builds home-feed sections from several parallel feed calls (the shape
// most bespoke providers expose: a trending list + a popular list + …).
// Fails only when every feed fails; the first failure's error is used.
async function sectionsFromFeeds(
  ctx: Ctx,
  r: Resolved,
  feeds: { title: string; path: string; auth: AuthStyle }[],
): Promise<
  | { ok: true; sections: { title: string; items: DramaItem[] }[] }
  | { ok: false; result: ApiResult }
> {
  const results = await Promise.all(
    feeds.map((f) => buzzFetch(ctx, r.base, f.path, f.auth)),
  );
  const sections: { title: string; items: DramaItem[] }[] = [];
  let firstFailure: ApiResult | null = null;
  for (let i = 0; i < feeds.length; i++) {
    const res = results[i];
    const feed = feeds[i];
    if (!res || !feed) continue;
    if (!res.ok) {
      if (!firstFailure) firstFailure = res;
      continue;
    }
    const items = toDramaList(res.data, r.info.slug);
    if (items.length > 0) sections.push({ title: feed.title, items });
  }
  if (sections.length === 0 && firstFailure) {
    return { ok: false, result: firstFailure };
  }
  return { ok: true, sections };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Genre / category browsing
// ---------------------------------------------------------------------------
//
// Categories are the providers' OWN genre/tag names — the same names the
// catalog mapper puts on each DramaItem's `genre` string — so the list a
// provider shows (getCategories) and the filter browseGenre applies can
// never drift apart, and every shown category has real videos behind it.

const GENRE_SCAN_PAGES = 5; // catalog pages scanned per browseGenre page
const GENRE_SCAN_BUDGET_MS = 20000; // soft per-call scan budget
const CATEGORY_SCAN_PAGES = 4; // catalog pages sampled by getCategories

function normalizeTagName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

// The individual genre/tag names on one catalog item (its `genre` field
// is the provider's tag list joined with ", " by the mapper).
function itemGenreNames(item: DramaItem): string[] {
  if (!item.genre) return [];
  return item.genre
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

type PineCategory = { id: string; name: string };

// PineDrama's native genre categories (scene=3 in its /category list),
// cached in the catalog cache so genre browsing and the category list
// share one fetch. Names are the provider's own category names.
async function fetchPinedramaCategories(
  ctx: Ctx,
  r: Resolved,
): Promise<
  | { ok: true; list: PineCategory[] }
  | { ok: false; result: ApiResult }
> {
  const cached = await readCatalogCache<PineCategory[]>(ctx, "pinedrama:categories");
  if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
    return { ok: true, list: cached.data };
  }
  const result = await buzzFetch(ctx, r.base, `/category?lang=id`, "code", {
    timeoutMs: 12000,
    maxRetries: 1,
  });
  if (!result.ok) return { ok: false, result };
  const rec = asRecord(result.data);
  const rawList = rec && Array.isArray(rec.categories) ? rec.categories : [];
  const list: PineCategory[] = [];
  for (const c of rawList) {
    const cr = asRecord(c);
    if (!cr) continue;
    if (toNumber(cr.scene) !== 3) continue;
    const id = typeof cr.category_id === "string" ? cr.category_id : null;
    const name =
      firstString(cr, ["name", "category_name", "title", "label"]) ?? null;
    if (id && name) list.push({ id, name });
  }
  if (list.length === 0) {
    return {
      ok: false,
      result: {
        ok: false,
        kind: "api_error",
        message: "PineDrama tidak mengembalikan daftar kategori katalog.",
      },
    };
  }
  await writeCatalogCache(ctx, "pinedrama:categories", list);
  return { ok: true, list };
}
// One page of a provider's full catalog, fetched live (no cache) —
// the single implementation behind browseCatalog's per-page cache
// AND the genre scan (browseGenre filters these same pages by tag,
// so a category can never drift out of sync with the catalog).
async function fetchBrowsePageLive(
  ctx: Ctx,
  provider: string,
  page: number,
): Promise<BrowsePayload> {
  const r = await resolveAdapter(ctx, provider);
  if ("error" in r) {
    return {
      status: "api_error" as const,
      message: r.error,
      items: [],
      hasMore: false,
      totalCount: null,
    };
  }
  const slug = r.info.slug;
  const fail = (result: ApiResult) => {
    const err = errOf(result);
    return {
      status: err.kind,
      message: err.message,
      items: [] as DramaItem[],
      hasMore: false,
      totalCount: null,
    };
  };
  const done = (items: DramaItem[], hasMore: boolean, total: number | null) => ({
    status: "ok" as const,
    message: null,
    items,
    hasMore: items.length === 0 ? false : hasMore,
    totalCount: total,
  });
  const emptyPage = {
    status: "ok" as const,
    message: null,
    items: [] as DramaItem[],
    hasMore: false,
    totalCount: null,
  };

  if (r.family === "idrama") {
    // Genre scans and the category counter read catalog pages through
    // here; for iDrama those pages are windows of its persistent
    // tab→section walk (the same windows Jelajahi shows).
    const w = await idramaBrowseCatalog(ctx, r, page);
    return {
      status: w.status,
      message: w.message,
      items: w.items,
      hasMore: w.hasMore,
      totalCount: w.totalCount,
    };
  }
  if (r.family === "shortmax") {
    // ShortMax ignores the page parameter: /popular returns its whole
    // list (100+ titles) in one response, so page 1 is the catalog.
    if (page > 1) return emptyPage;
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/v1/popular?lang=id&page=1`,
      "code",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    return done(items, false, items.length);
  }
  if (r.family === "goodshort") {
    const result = await buzzFetch(
      ctx,
      r.base,
      `/home?lang=in&channel=-1&page=${page}&size=24`,
      "code",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    // The home envelope reports the real catalog size itself:
    // data {current, pages: 13, total: 300} (verified live) — use
    // it instead of guessing from the page's item count.
    const dataRec = asRecord(asRecord(result.data)?.data);
    const total = dataRec ? toNumber(dataRec.total) : null;
    const pages = dataRec ? toNumber(dataRec.pages) : null;
    const current = dataRec ? toNumber(dataRec.current) : null;
    return done(
      items,
      pages != null ? (current ?? page) < pages : items.length >= 24,
      total,
    );
  }
  if (r.family === "netshort") {
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/home/${page}?lang=in`,
      "both",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    return done(items, items.length > 0, null);
  }
  if (r.family === "dramawave") {
    // No verified pagination: the catalog is home + recommend, page 1.
    if (page > 1) return emptyPage;
    const [home, recommend] = await Promise.all([
      buzzFetch(ctx, r.base, `/api/home?lang=in`, "both"),
      buzzFetch(ctx, r.base, `/api/recommend?lang=in`, "both"),
    ]);
    if (!home.ok && !recommend.ok) {
      return fail(!home.ok ? home : recommend);
    }
    const seen = new Set<string>();
    const items: DramaItem[] = [];
    for (const res of [home, recommend]) {
      if (!res.ok) continue;
      for (const item of toDramaList(res.data, slug)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }
    return done(items, false, items.length);
  }
  if (r.family === "reelshort") {
    // The full catalog lives on the docs' shelf endpoint:
    // /shelf/2009269?page=N&limit=24 paginates the whole list
    // (356 unique titles verified live) and ends honestly with
    // is_finished=1 on the last page. (/home is only a 24-title
    // recommendation window — it is NOT the catalog.) The shelf
    // feed has stall blocks (a few consecutive pages can repeat
    // already-seen titles mid-list), so hasMore follows the
    // provider's own is_finished flag, never a single dry page.
    const result = await buzzFetch(
      ctx,
      r.base,
      `/shelf/2009269?page=${page}&limit=24&lang=in`,
      "both",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const finished =
      rec != null &&
      (rec.is_finished === true || rec.is_finished === 1);
    return done(items, !finished && items.length > 0, null);
  }
  if (r.family === "flextv") {
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/drama/list?page=${page}`,
      "both",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    const meta = pageMeta(result.data);
    return done(items, meta.hasMore ?? items.length > 0, meta.total);
  }
  if (r.family === "pinedrama") {
    // Unreachable: the handler routes PineDrama to the persistent
    // category walk before this cached path. Kept as a guard.
    return fail({
      ok: false,
      kind: "api_error",
      message: "Katalog PineDrama sedang disiapkan. Coba lagi sebentar.",
    });
  }
  if (r.family === "starshort") {
    // StarShort has no paged catalog endpoint: its four content
    // lists (trending/hot/latest/recommended) are fixed 10-title
    // windows whose page param is ignored, and they only answer
    // under locale=in (locale=id returns an empty list). Their
    // deduped union — 26 unique titles, verified live 2026-12-06 —
    // is the whole browsable catalog; the ids resolve fine through
    // the locale=id detail/episode calls.
    if (page > 1) return emptyPage;
    const lists = await Promise.all([
      buzzFetch(ctx, r.base, `/api/starshort/content/trending?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/hot?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/latest?locale=in`, "code"),
      buzzFetch(ctx, r.base, `/api/starshort/content/recommended?locale=in`, "code"),
    ]);
    const okLists = lists.filter((l) => l.ok);
    if (okLists.length === 0) {
      const firstBad = lists.find((l) => !l.ok);
      if (firstBad) return fail(firstBad);
    }
    const seen = new Set<string>();
    const items: DramaItem[] = [];
    for (const l of okLists) {
      if (!l.ok) continue;
      for (const item of toDramaList(l.data, slug)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }
    return done(items, false, items.length);
  }
  if (r.family === "stardusttv") {
    // The hot-list ignores its page param (the same 15 titles on
    // every page). The real catalog is the search endpoint with an
    // EMPTY keyword: {total: 281, last_page: 12, dramas: […]} at
    // page_size=24 (verified live 2026-12-06).
    const result = await buzzFetch(
      ctx,
      r.base,
      `/video/search?keyword=&page=${page}&page_size=24&lang=id_ID`,
      "both",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const total = rec ? toNumber(rec.total) : null;
    const lastPage = rec ? toNumber(rec.last_page) : null;
    return done(
      items,
      lastPage != null ? page < lastPage : items.length >= 24,
      total,
    );
  }
  if (r.family === "reelbuzz") {
    // /api/dramas paginates by a TRUE row offset, but each call
    // returns only 18 titles — a stride of 20 (the limit param)
    // would silently skip 2 titles per page. The envelope reports
    // {hasMore, total: 516} itself (verified live 2026-12-06; the
    // last page, offset 504, returns 12 titles, hasMore=false).
    const result = await buzzFetch(
      ctx,
      r.base,
      `/api/dramas?offset=${(page - 1) * 18}&limit=20`,
      "code",
    );
    if (!result.ok) return fail(result);
    const items = toDramaList(result.data, slug);
    const rec = asRecord(result.data);
    const total = rec ? toNumber(rec.total) : null;
    const envHasMore =
      rec && typeof rec.hasMore === "boolean" ? rec.hasMore : null;
    return done(
      items,
      envHasMore ?? items.length >= 18,
      total,
    );
  }
  if (BESPOKE_FAMILIES.has(r.family)) {
    // Per-family full-catalog paging, mirroring each provider's own
    // documented list endpoint. Single-shot catalogs return
    // everything on page 1 (like ShortMax/ReelShort above).
    const p = page;
    type PagedSpec = { path: string; auth: AuthStyle; pageSize?: number };
    const paged: Partial<Record<Family, PagedSpec>> = {
      melolo: {
        path: `/api/home?lang=id&offset=${(p - 1) * 18}`,
        auth: "code",
        pageSize: 18,
      },
      fundrama: {
        path: `/api/fundrama/dramas?lang=id&page=${p}&limit=20`,
        auth: "code",
        pageSize: 20,
      },
      microdrama: {
        path: `/api/microdrama/list?lang=id&page=${p}&limit=20`,
        auth: "code",
        pageSize: 20,
      },
      dotdrama: {
        path: `/api/drama/list?lang=id&page=${p}&limit=18`,
        auth: "both",
        pageSize: 18,
      },
      rapidtv: {
        path: `/api/drama/list?lang=id&page=${p}&limit=18`,
        auth: "both",
        pageSize: 18,
      },
      freereels: {
        path: `/api/freereels/popular?page=${p}&lang=id`,
        auth: "both",
      },
      dramabite: { path: `/module?page=${p}&lang=id`, auth: "both" },
      serialplus: {
        path: `/api/home?lang=id&page=${p}`,
        auth: "code",
      },
      shortswave: {
        path: `/api/all?page=${p}&size=24&lang=id`,
        auth: "code",
        pageSize: 24,
      },
      reelife: {
        path: `/api/v1/home?page=${p}&lang=id`,
        auth: "both",
      },
      topdrama: {
        path: `/dramas?page=${p}&size=20&lang=id`,
        auth: "xtoken",
        pageSize: 20,
      },
      zebrashort: {
        path: `/dramas?page=${p}&pagesize=20`,
        auth: "xtoken",
        pageSize: 20,
      },
      velolo: {
        path: `/home?lang=id&page=${p}&page_size=20`,
        auth: "both",
        pageSize: 20,
      },
      vigloo: {
        path: `/api/dramas?limit=20&offset=${(p - 1) * 20}&lang=id`,
        auth: "xtoken",
        pageSize: 20,
      },
      flickreels: {
        path: `/api/list?lang=en&page=${p}&page_size=12&category_id=0`,
        auth: "both",
        pageSize: 12,
      },
      // (reelbuzz has a dedicated branch above: its offset is a
      // true row offset with an 18-title page size, and its
      // envelope reports hasMore/total itself.)
      happyshort: {
        path: `/api/hs/home?page=${p}&size=20&lang=id`,
        auth: "both",
        pageSize: 20,
      },
      raptdrama: {
        path: `/api/raptdrama/browse?page=${p}&limit=20`,
        auth: "both",
        pageSize: 20,
      },
      flareflow: {
        path: `/api/class?lang=id&id=0&page=${p}&pageSize=15&sort=hot&order=desc`,
        auth: "code",
        pageSize: 15,
      },
    };
    const spec = paged[r.family];
    if (spec) {
      const result = await buzzFetch(ctx, r.base, spec.path, spec.auth);
      if (!result.ok) return fail(result);
      const items =
        r.family === "cubetv"
          ? cubetvRowItems(result.data, slug)
          : toDramaList(result.data, slug);
      return done(
        items,
        spec.pageSize != null
          ? items.length >= spec.pageSize
          : items.length > 0,
        null,
      );
    }
    if (r.family === "cubetv") {
      // /api/home IGNORES its page param (it only previews each
      // module's first titles — the same ~59 unique titles on every
      // page). The full catalog is the home rows' "Semua Serial"
      // (all series) module, paged via the docs' load-more
      // endpoint /api/module?moduleid=…&page=N: 30/page, zero
      // overlap, envelope total=330 (verified live 2026-12-06).
      let moduleId: string | null = null;
      const home = await buzzFetch(
        ctx,
        r.base,
        `/api/home?lang=id&page=1`,
        "both",
      );
      if (home.ok) {
        const rec = asRecord(home.data);
        const rows = rec && Array.isArray(rec.rows) ? rec.rows : [];
        // Among the rows, the all-series module is the one named
        // like "Semua Serial" with the most preview videos —
        // "Pilihan Semua" (everyone's choice, a handful of titles)
        // also contains the word, so a plain name match is not
        // enough; the largest matching module wins, and the
        // largest module overall is the fallback.
        let bestAllCount = -1;
        let bestAnyCount = -1;
        let bestAnyId: string | null = null;
        for (const row of rows) {
          const rr = asRecord(row);
          if (!rr || typeof rr.moduleid !== "string") continue;
          const name =
            typeof rr.moduleName === "string" ? rr.moduleName : "";
          const count = Array.isArray(rr.videos) ? rr.videos.length : 0;
          if (/semua|all/i.test(name) && count > bestAllCount) {
            bestAllCount = count;
            moduleId = rr.moduleid;
          }
          if (count > bestAnyCount) {
            bestAnyCount = count;
            bestAnyId = rr.moduleid;
          }
        }
        if (!moduleId) moduleId = bestAnyId;
      }
      if (moduleId) {
        const result = await buzzFetch(
          ctx,
          r.base,
          `/api/module?lang=id&moduleid=${encodeURIComponent(moduleId)}&page=${p}`,
          "both",
        );
        if (!result.ok) return fail(result);
        const items = toDramaList(result.data, slug);
        const rec = asRecord(result.data);
        const total = rec ? toNumber(rec.total) : null;
        const rawCount =
          rec && Array.isArray(rec.rows) ? rec.rows.length : items.length;
        return done(
          items,
          total != null
            ? (p - 1) * 30 + rawCount < total
            : rawCount >= 30,
          total,
        );
      }
      // Fallback when the module cannot be resolved: the home
      // preview rows, page 1 only (the provider ignores paging).
      if (p > 1) return emptyPage;
      if (!home.ok) return fail(home);
      const items = cubetvRowItems(home.data, slug);
      return done(items, false, items.length);
    }
    // Single-shot catalogs: the whole list arrives in one response.
    const oneShot: Partial<
      Record<Family, { path: string; auth: AuthStyle }>
    > = {
      storyreel: { path: `/api/v1/home?lang=id&tab=1`, auth: "both" },
      moboreels: { path: `/api/v1/series?lang=id`, auth: "code" },
    };
    const shot = oneShot[r.family];
    if (shot) {
      if (p > 1) return emptyPage;
      const result = await buzzFetch(ctx, r.base, shot.path, shot.auth);
      if (!result.ok) return fail(result);
      const items = toDramaList(result.data, slug);
      return done(items, false, items.length);
    }
    return fail({
      ok: false,
      kind: "api_error",
      message: `Jelajahi belum tersedia untuk ${r.info.name}.`,
    });
  }
  // Uniform family: /api/{slug}/browse?page=N (DramaBox paginates with a
  // hasNext envelope; other uniform hosts answer or error honestly).
  const result = await uniformFetch(ctx, r, "browse", {
    page: String(page),
  });
  if (!result.ok) return fail(result);
  const items = toDramaList(result.data, slug);
  const meta = pageMeta(result.data);
  return done(items, meta.hasMore ?? true, meta.total);
}

// ---------------------------------------------------------------------------
// Home extras: themed collections, personal recommendations, and the
// "watch it complete on another provider" lookup for partial providers.
// ---------------------------------------------------------------------------

// The four story themes of the home "Koleksi Bertema" menu. A title
// belongs to a theme when the provider's own genre tags or the title
// itself carry one of the theme's words — search results are filtered
// by the same words, so a fuzzy provider search can never smuggle an
// unrelated title into a collection.
const HOME_THEMES: {
  key: string;
  title: string;
  words: string[];
  keywords: string[];
}[] = [
  {
    key: "ceo-dingin",
    title: "CEO Dingin",
    words: ["ceo"],
    keywords: ["CEO Dingin", "Istri CEO"],
  },
  {
    key: "balas-dendam",
    title: "Balas Dendam",
    words: ["dendam", "revenge"],
    keywords: ["Balas Dendam", "Dendam"],
  },
  {
    key: "reinkarnasi",
    title: "Reinkarnasi",
    words: [
      "reinkarnasi",
      "terlahir kembali",
      "lahir kembali",
      "reborn",
      "reincarnat",
    ],
    keywords: ["Terlahir Kembali", "Reinkarnasi"],
  },
  {
    key: "pernikahan-kontrak",
    title: "Pernikahan Kontrak",
    words: ["kontrak", "contract"],
    keywords: ["Istri Kontrak", "Pernikahan Kontrak"],
  },
];

function itemMatchesWords(item: DramaItem, words: string[]): boolean {
  const hay = `${item.title} ${item.genre ?? ""}`.toLowerCase();
  return words.some((w) => hay.includes(w));
}

function dedupeItems(items: DramaItem[]): DramaItem[] {
  const seen = new Set<string>();
  const out: DramaItem[] = [];
  for (const item of items) {
    const key = `${item.provider}:${item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

// The first catalog pages of one provider, through the same per-page
// cache Jelajahi uses — the pool themed collections and recommendations
// match genre tags against.
async function fetchBrowsePool(
  ctx: Ctx,
  provider: string,
  pages: number,
): Promise<DramaItem[]> {
  const results = await Promise.all(
    Array.from({ length: pages }, (_, i) =>
      withCatalogCache(ctx, `browse:${provider.toLowerCase()}:${i + 1}`, false, () =>
        fetchBrowsePageLive(ctx, provider, i + 1),
      ).catch(() => null),
    ),
  );
  const items: DramaItem[] = [];
  for (const page of results) {
    if (page && page.status === "ok") items.push(...page.items);
  }
  return dedupeItems(items);
}

// One provider title search, filtered to titles that really carry one
// of `words` (in title or genre). Failures answer [] — a themed rail
// or recommendation list simply gets shorter, never broken.
async function searchFiltered(
  ctx: Ctx,
  r: Resolved,
  keyword: string,
  words: string[],
): Promise<DramaItem[]> {
  try {
    const result = await fetchSearch(ctx, r, keyword, 1, {
      timeoutMs: 15000,
      maxRetries: 0,
      fast: true,
    });
    if (!result.ok) return [];
    return toDramaList(result.data, r.info.slug).filter((item) =>
      itemMatchesWords(item, words),
    );
  } catch {
    return [];
  }
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(sulih suara\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Finds the SAME title (exact normalized-title match) on another
// provider whose episodes are complete, for titles this provider only
// partially has (iDrama). RapidTV does not need the search: its catalog
// ids ARE FunDrama ids (same shared catalog — verified live 2026-12-08:
// the single RapidTV video file is byte-identical to FunDrama's
// Episode 1 file for the same id), so its alternate is resolved
// deterministically in getEpisodes. Results (including "none") are
// cached in the catalog cache so detail/watch loads stay fast.
async function findAlternateByTitle(
  ctx: Ctx,
  title: string,
  excludeSlug: string,
  cacheKey: string,
): Promise<AlternateProvider | null> {
  const hit = await readCatalogCache<{
    status: string;
    alternate: AlternateProvider | null;
  }>(ctx, cacheKey);
  if (hit && Date.now() - hit.at < CATALOG_CACHE_TTL_MS) {
    return hit.data.alternate;
  }
  const candidates = [
    "dramabox",
    "melolo",
    "netshort",
    "fundrama",
    "shortmax",
    "reelshort",
    "flextv",
    "pinedrama",
  ].filter((slug) => slug !== excludeSlug);
  const wanted = normalizeTitle(title);
  let found: AlternateProvider | null = null;
  await Promise.all(
    candidates.map(async (slug) => {
      if (found) return;
      try {
        const r = await resolveAdapter(ctx, slug);
        if ("error" in r) return;
        const result = await fetchSearch(ctx, r, title, 1, {
          timeoutMs: 12000,
          maxRetries: 0,
          fast: true,
        });
        if (!result.ok) return;
        const match = toDramaList(result.data, slug).find(
          (item) =>
            normalizeTitle(item.title) === wanted &&
            (item.episodes == null || item.episodes > 1),
        );
        if (match && !found) {
          found = {
            provider: slug,
            name: r.info.name,
            dramaId: match.id,
            title: match.title,
            cover: match.cover,
            episodes: match.episodes,
          };
        }
      } catch {
        // One provider failing never blocks the others.
      }
    }),
  );
  await writeCatalogCache(ctx, cacheKey, { status: "ok", alternate: found });
  return found;
}

export const Actions = {
  getApiSettings: defineAction({
    description:
      "ADMIN ONLY: reports whether a DramaBuzz key is connected (masked preview only) for the API settings section of the admin page. Requires the admin token.",
    request: z.object({ adminToken: z.string().min(1).max(200) }),
    response: z.object({
      connected: z.boolean(),
      keyPreview: z.string().nullable(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const key = await getApiKey(ctx);
      return {
        connected: key != null,
        keyPreview: key ? `••••••••${key.slice(-4)}` : null,
      };
    },
  }),

  saveApiKey: defineAction({
    description:
      "ADMIN ONLY: stores the owner's DramaBuzz key server-side so catalog actions can call the provider APIs. Requires the admin token.",
    request: z.object({
      apiKey: z.string().trim().min(8).max(300),
      adminToken: z.string().min(1).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.settings)
        .values({ key: "dracin_api_key", value: args.apiKey })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value: args.apiKey },
        });
      // A different key means a different catalog: drop every cached
      // response (and the provider directory) gathered under the old key.
      await clearCatalogCache(ctx);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  removeApiKey: defineAction({
    description:
      "ADMIN ONLY: removes the stored DramaBuzz key, disconnecting the catalog. Requires the admin token.",
    request: z.object({ adminToken: z.string().min(1).max(200) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.settings)
        .where(eq(schema.settings.key, "dracin_api_key"));
      await clearCatalogCache(ctx);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  testApiConnection: defineAction({
    description:
      "ADMIN ONLY: calls the DramaBuzz status endpoint with the stored key and reports how many platforms are active. Requires the admin token.",
    request: z.object({ adminToken: z.string().min(1).max(200) }),
    response: z.object({
      status: catalogStatus,
      message: z.string().nullable(),
      onlineCount: z.number().nullable(),
      totalProviders: z.number().nullable(),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      // Fresh read on purpose: the test must report whether the stored key
      // works right now, not serve the cached/stale directory.
      const dir = await fetchDirectory(ctx, { fresh: true });
      if (!dir.ok) {
        return {
          status: dir.kind,
          message: dir.message,
          onlineCount: null,
          totalProviders: null,
        };
      }
      const active = dir.providers.filter((p) => p.status === "active").length;
      return {
        status: "ok" as const,
        message: "Koneksi ke DramaBuzz berhasil.",
        onlineCount: active,
        totalProviders: dir.providers.length,
      };
    },
  }),

  getProviders: defineAction({
    description:
      "Lists every DramaBuzz platform from the live /api/status directory (slug, display name, status, capability tier, total catalog title count) for the provider picker — all platforms, including maintenance ones, sorted so playable providers come first, then catalog-only, then broken, then maintenance/coming. totalCount is the verified catalog total (see PROVIDER_TOTAL_TITLES); null when the provider's total cannot be determined, with totalApprox true for the rotating FreeReels window (~25).",
    request: z.object({}),
    response: z.object({
      status: catalogStatus,
      message: z.string().nullable(),
      stale: z.boolean(),
      providers: z.array(
        z.object({
          slug: z.string(),
          name: z.string(),
          status: z.string(),
          capability: z.string(),
          totalCount: z.number().nullable(),
          totalApprox: z.boolean(),
        }),
      ),
    }),
    async handler(ctx) {
      const dir = await fetchDirectory(ctx);
      if (!dir.ok) {
        return {
          status: dir.kind,
          message: dir.message,
          stale: false,
          providers: [],
        };
      }
      const providers = dir.providers
        .map((p) => {
          const known = PROVIDER_TOTAL_TITLES[p.slug];
          return {
            slug: p.slug,
            name: p.name,
            status: p.status,
            capability: providerCapability(p) as string,
            totalCount: known ? known.total : null,
            totalApprox: known ? known.approx : false,
          };
        })
        .sort((a, b) => {
          const tier =
            (CAPABILITY_ORDER[a.capability as ProviderCapability] ?? 0) -
            (CAPABILITY_ORDER[b.capability as ProviderCapability] ?? 0);
          return tier !== 0 ? tier : a.name.localeCompare(b.name);
        });
      return {
        status: "ok" as const,
        message: null,
        stale: dir.stale,
        providers,
      };
    },
  }),

  getHomeFeed: defineAction({
    description:
      "Returns the homepage feed (trending/popular/new sections) for one provider: fresh server cache (15 min) when available, a live DramaBuzz fetch otherwise, and the last stored copy marked stale when the provider is unreachable.",
    request: z.object({
      provider: z.string().min(1).max(40),
      page: z.number().int().min(1).max(50).default(1),
      forceRefresh: z.boolean().default(false),
    }),
    response: homeResponse,
    async handler(ctx, args) {
      const live = async (): Promise<HomePayload> => {
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, sections: [] };
      }
      const name = r.info.name;
      const slug = r.info.slug;
      const emptyMsg =
        r.family === "velolo"
          ? `${name} tidak mengembalikan data drama untuk kunci akses ini: server Velolo menjawab kosong (null) di semua endpoint katalog resminya, jadi belum ada film yang bisa ditampilkan dari provider ini.`
          : `${name} tidak mengembalikan data drama saat ini.`;
      const sections: { title: string; items: DramaItem[] }[] = [];
      const fail = (result: ApiResult) => {
        const err = errOf(result);
        return { status: err.kind, message: err.message, sections: [] };
      };

      if (r.family === "shortmax") {
        const feeds: { title: string; path: string }[] = [
          { title: "Populer", path: `/api/v1/popular?lang=id&page=${args.page}` },
          { title: "Baru Rilis", path: `/api/v1/new?lang=id&page=${args.page}` },
          { title: "Sedang Hot", path: `/api/v1/hot?lang=id&page=${args.page}` },
        ];
        const results = await Promise.all(
          feeds.map((f) => buzzFetch(ctx, r.base, f.path, "code")),
        );
        if (results.every((x) => !x.ok)) {
          const first = results[0];
          return first
            ? fail(first)
            : { status: "api_error" as const, message: emptyMsg, sections: [] };
        }
        for (let i = 0; i < feeds.length; i++) {
          const res = results[i];
          const feed = feeds[i];
          if (!res || !res.ok || !feed) continue;
          const items = toDramaList(res.data, slug);
          if (items.length > 0) sections.push({ title: feed.title, items });
        }
      } else if (r.family === "goodshort") {
        const result = await buzzFetch(
          ctx,
          r.base,
          `/home?lang=in&channel=-1&page=${args.page}&size=24`,
          "code",
        );
        if (!result.ok) return fail(result);
        const items = toDramaList(result.data, slug);
        if (items.length > 0) {
          sections.push({
            title: args.page > 1 ? `Jelajahi · Halaman ${args.page}` : `Baru di ${name}`,
            items,
          });
        }
      } else if (r.family === "netshort") {
        const result = await buzzFetch(
          ctx,
          r.base,
          `/api/home/${args.page}?lang=in`,
          "both",
        );
        if (!result.ok) return fail(result);
        const rec = asRecord(result.data);
        const inner = rec ? asRecord(rec.data) : null;
        const title =
          inner && typeof inner.contentName === "string"
            ? inner.contentName
            : `Baru di ${name}`;
        const items = toDramaList(result.data, slug);
        if (items.length > 0) sections.push({ title, items });
      } else if (r.family === "dramawave") {
        const [home, recommend] = await Promise.all([
          buzzFetch(ctx, r.base, `/api/home?lang=in`, "both"),
          buzzFetch(ctx, r.base, `/api/recommend?lang=in`, "both"),
        ]);
        if (!home.ok && !recommend.ok) {
          return fail(!home.ok ? home : recommend);
        }
        if (home.ok) {
          const items = toDramaList(home.data, slug);
          if (items.length > 0) {
            sections.push({ title: `Baru di ${name}`, items });
          }
        }
        if (recommend.ok) {
          const items = toDramaList(recommend.data, slug);
          if (items.length > 0) {
            sections.push({ title: "Rekomendasi", items });
          }
        }
      } else if (r.family === "reelshort") {
        // ReelShort's own layout (docs: reelshort.goodbos.online/api.html):
        // root-level /trending ({popular:[…]}) and /home ({books:[…]}),
        // lang "in" (its "id" is rejected with invalid_lang).
        const [trending, home] = await Promise.all([
          buzzFetch(ctx, r.base, `/trending?lang=in`, "both"),
          buzzFetch(ctx, r.base, `/home?lang=in`, "both"),
        ]);
        if (!trending.ok && !home.ok) {
          return fail(!trending.ok ? trending : home);
        }
        if (trending.ok) {
          const items = toDramaList(trending.data, slug);
          if (items.length > 0) sections.push({ title: "Trending", items });
        }
        if (home.ok) {
          const items = toDramaList(home.data, slug);
          if (items.length > 0) {
            sections.push({ title: `Baru di ${name}`, items });
          }
        }
      } else if (r.family === "flextv") {
        // FlexTV's own layout (docs: flextv.goodbos.online/api.html):
        // /api/drama/popular|newest|home, each {code:0, data:{dramas:[…]}}.
        const feeds: { title: string; path: string }[] = [
          { title: "Populer", path: "/api/drama/popular" },
          { title: "Terbaru", path: "/api/drama/newest" },
          { title: `Baru di ${name}`, path: "/api/drama/home" },
        ];
        const results = await Promise.all(
          feeds.map((f) => buzzFetch(ctx, r.base, f.path, "both")),
        );
        if (results.every((x) => !x.ok)) {
          const first = results[0];
          return first
            ? fail(first)
            : { status: "api_error" as const, message: emptyMsg, sections: [] };
        }
        for (let i = 0; i < feeds.length; i++) {
          const res = results[i];
          const feed = feeds[i];
          if (!res || !res.ok || !feed) continue;
          const items = toDramaList(res.data, slug);
          if (items.length > 0) sections.push({ title: feed.title, items });
        }
      } else if (r.family === "pinedrama") {
        // PineDrama's own layout (docs: pinedrama.goodbos.online/api.html):
        // root-level /home — scene=2 is trending, scene=1 browses all —
        // answers {collections|results: [{collection_id, title, cover,
        // total_episodes}], page, next_page}; key as the `code` param.
        const [trending, all] = await Promise.all([
          buzzFetch(
            ctx,
            r.base,
            `/home?scene=2&count=15&page=1&lang=id`,
            "code",
          ),
          buzzFetch(
            ctx,
            r.base,
            `/home?scene=1&count=15&page=${args.page}&lang=id`,
            "code",
          ),
        ]);
        if (!trending.ok && !all.ok) {
          return fail(!trending.ok ? trending : all);
        }
        if (trending.ok) {
          const items = toDramaList(trending.data, slug);
          if (items.length > 0) sections.push({ title: "Trending", items });
        }
        if (all.ok) {
          const items = toDramaList(all.data, slug);
          if (items.length > 0) {
            sections.push({
              title:
                args.page > 1
                  ? `Jelajahi · Halaman ${args.page}`
                  : `Baru di ${name}`,
              items,
            });
          }
        }
      } else if (r.family === "idrama") {
        // iDrama's home is its /hot payload: three ranked lists (hot,
        // new, recommended) of full catalog records. (/home carries
        // only the tab navigation — no titles.) Records are stashed
        // for detail/play synthesis.
        const result = await idramaFetch(ctx, r, `/hot?lang=id`);
        if (!result.ok) return fail(result);
        await stashIdramaRecords(ctx, result.data);
        const rec = asRecord(result.data);
        const lists: { title: string; key: string }[] = [
          { title: "Sedang Tren", key: "hot_drama_list" },
          { title: `Baru di ${name}`, key: "new_drama_list" },
          { title: "Rekomendasi", key: "recommend_plays" },
        ];
        for (const l of lists) {
          const items = rec ? toDramaList(rec[l.key], slug) : [];
          if (items.length > 0) sections.push({ title: l.title, items });
        }
      } else if (r.family === "cubetv") {
        const result = await buzzFetch(
          ctx,
          r.base,
          `/api/home?lang=id&page=${args.page}`,
          "both",
        );
        if (!result.ok) return fail(result);
        sections.push(...cubetvRowSections(result.data, slug));
      } else if (r.family === "dramabite") {
        const [home, module] = await Promise.all([
          buzzFetch(ctx, r.base, `/home?lang=id`, "both"),
          buzzFetch(
            ctx,
            r.base,
            `/module?page=${args.page}&lang=id`,
            "both",
          ),
        ]);
        if (!home.ok && !module.ok) {
          return fail(!home.ok ? home : module);
        }
        if (home.ok) {
          sections.push(...dramabiteHomeSections(home.data, slug));
        }
        if (module.ok) {
          const items = toDramaList(module.data, slug);
          if (items.length > 0) {
            sections.push({ title: "Rekomendasi", items });
          }
        }
      } else if (BESPOKE_FAMILIES.has(r.family)) {
        // Every remaining bespoke family exposes plain list feeds; the
        // per-family feed table below mirrors each provider's own docs.
        const p = args.page;
        const feedSets: Record<
          string,
          { title: string; path: string; auth: AuthStyle }[]
        > = {
          melolo: [
            {
              title: "Trending",
              path: `/api/home?lang=id&offset=${(p - 1) * 36}`,
              auth: "code",
            },
            {
              title: `Baru di ${name}`,
              path: `/api/home?lang=id&offset=${(p - 1) * 36 + 18}`,
              auth: "code",
            },
          ],
          starshort: [
            { title: "Trending", path: `/api/starshort/content/trending?locale=id`, auth: "code" },
            { title: "Sedang Hot", path: `/api/starshort/content/hot?locale=id`, auth: "code" },
            { title: `Baru di ${name}`, path: `/api/starshort/content/latest?locale=id&p=${p}`, auth: "code" },
            { title: "Rekomendasi", path: `/api/starshort/content/recommended?locale=id`, auth: "code" },
          ],
          freereels: [
            { title: "Untukmu", path: `/api/freereels/foryou?page=${p}&lang=id`, auth: "both" },
            { title: "Populer", path: `/api/freereels/popular?page=1&lang=id`, auth: "both" },
            { title: `Baru di ${name}`, path: `/api/freereels/new?page=1&lang=id`, auth: "both" },
          ],
          fundrama: [
            { title: `Baru di ${name}`, path: `/api/fundrama/dramas?lang=id&page=${p}&limit=20`, auth: "code" },
          ],
          microdrama: [
            { title: `Baru di ${name}`, path: `/api/microdrama/list?lang=id&page=${p}&limit=20`, auth: "code" },
          ],
          dotdrama: [
            { title: `Baru di ${name}`, path: `/api/drama/list?lang=id&page=${p}&limit=18`, auth: "both" },
            { title: "Pilihan Editor", path: `/api/collections?lang=id`, auth: "both" },
          ],
          rapidtv: [
            { title: `Baru di ${name}`, path: `/api/drama/list?lang=id&page=${p}&limit=18`, auth: "both" },
          ],
          flareflow: [
            { title: "Trending", path: `/api/trending?lang=id`, auth: "code" },
            { title: "Populer", path: `/api/popular?lang=id`, auth: "code" },
            { title: `Baru di ${name}`, path: `/api/home?lang=id`, auth: "code" },
          ],
          serialplus: [
            { title: "Populer", path: `/api/home?lang=id&page=${p}`, auth: "code" },
            { title: `Baru di ${name}`, path: `/api/latest?lang=id&page=${p}`, auth: "code" },
          ],
          shortswave: [
            { title: `Baru di ${name}`, path: `/api/home?page=${p}&lang=id`, auth: "code" },
          ],
          reelife: [
            { title: `Baru di ${name}`, path: `/api/v1/home?page=${p}&lang=id`, auth: "both" },
            { title: "Peringkat Trending", path: `/api/v1/rank?type=trending&lang=id`, auth: "both" },
          ],
          topdrama: [
            { title: `Baru di ${name}`, path: `/dramas?page=${p}&size=20&lang=id`, auth: "xtoken" },
          ],
          zebrashort: [
            { title: "Trending", path: `/dramas/top?pagesize=20`, auth: "xtoken" },
            { title: `Baru di ${name}`, path: `/dramas?page=${p}&pagesize=20`, auth: "xtoken" },
          ],
          velolo: [
            { title: "Sedang Hot", path: `/hot?lang=id`, auth: "both" },
            { title: `Baru di ${name}`, path: `/new?lang=id&page=${p}&page_size=20`, auth: "both" },
          ],
          vigloo: [
            { title: `Baru di ${name}`, path: `/api/dramas?limit=20&offset=${(p - 1) * 20}&lang=id`, auth: "xtoken" },
            { title: "Populer", path: `/api/browse/programs?sortType=POPULAR&limit=20&lang=id`, auth: "xtoken" },
          ],
          flickreels: [
            { title: `Baru di ${name}`, path: `/api/home?lang=en&page=${p}`, auth: "both" },
            { title: "Trending", path: `/trending?lang=en`, auth: "both" },
          ],
          reelbuzz: [
            { title: `Baru di ${name}`, path: `/api/dramas?offset=${(p - 1) * 20}&limit=20`, auth: "code" },
          ],
          happyshort: [
            { title: `Baru di ${name}`, path: `/api/hs/home?page=${p}&size=20&lang=id`, auth: "both" },
            { title: "Untukmu", path: `/api/hs/foryou?lang=id`, auth: "both" },
          ],
          stardusttv: [
            { title: "Sedang Hot", path: `/video/hot-list?page=${p}&page_size=20&lang=id_ID`, auth: "both" },
          ],
          storyreel: [
            { title: `Baru di ${name}`, path: `/api/v1/home?lang=id&tab=1`, auth: "both" },
            { title: "Untukmu", path: `/api/v1/foryou?lang=id&page=${p}`, auth: "both" },
          ],
          moboreels: [
            { title: `Baru di ${name}`, path: `/api/v1/series?lang=id`, auth: "code" },
          ],
          raptdrama: [
            { title: "Trending", path: `/api/raptdrama/trending`, auth: "both" },
            { title: `Baru di ${name}`, path: `/api/raptdrama/new`, auth: "both" },
            { title: "Pilihan", path: `/api/raptdrama/featured`, auth: "both" },
          ],
        };
        const feeds = feedSets[r.family];
        if (!feeds) {
          return {
            status: "api_error" as const,
            message: emptyMsg,
            sections: [],
          };
        }
        const built = await sectionsFromFeeds(ctx, r, feeds);
        if (!built.ok) return fail(built.result);
        sections.push(...built.sections);
      } else {
        // Uniform pattern (DramaBox family + every other provider).
        const [trending, browse] = await Promise.all([
          uniformFetch(ctx, r, "trending", {}),
          uniformFetch(ctx, r, "browse", { page: String(args.page) }),
        ]);
        if (!trending.ok && !browse.ok) {
          return fail(!trending.ok ? trending : browse);
        }
        if (trending.ok) {
          const items = toDramaList(trending.data, slug);
          if (items.length > 0) sections.push({ title: "Trending", items });
        }
        if (browse.ok) {
          const items = toDramaList(browse.data, slug);
          if (items.length > 0) {
            sections.push({
              title:
                args.page > 1
                  ? `Jelajahi · Halaman ${args.page}`
                  : `Baru di ${name}`,
              items,
            });
          }
        }
      }

      if (sections.length === 0) {
        return { status: "api_error" as const, message: emptyMsg, sections: [] };
      }
      return { status: "ok" as const, message: null, sections };
      };
      return withCatalogCache(
        ctx,
        `home:${args.provider.toLowerCase()}:${args.page}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  getHomeHighlights: defineAction({
    description:
      "Returns one provider's fastest single list (trending/popular) so the home screen can paint posters immediately while the full feed loads; same 15-minute server cache and stale fallback as the other catalog reads.",
    request: z.object({
      provider: z.string().min(1).max(40),
      forceRefresh: z.boolean().default(false),
    }),
    response: listResponse,
    async handler(ctx, args) {
      return withCatalogCache(
        ctx,
        `highlights:${args.provider.toLowerCase()}`,
        args.forceRefresh,
        () => fetchHighlightsLive(ctx, args.provider),
      );
    },
  }),

  getThemedCollections: defineAction({
    description:
      "Returns the home Koleksi Bertema rails (CEO Dingin, Balas Dendam, Reinkarnasi, Pernikahan Kontrak) for one provider: real titles matched on the provider's own genre tags (first catalog pages) plus title-word searches filtered to the theme, through the 15-minute server catalog cache with stale fallback.",
    request: z.object({
      provider: z.string().min(1).max(40),
      forceRefresh: z.boolean().default(false),
    }),
    response: themedResponse,
    async handler(ctx, args) {
      const live = async (): Promise<ThemedPayload> => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return { status: "api_error" as const, message: r.error, collections: [] };
        }
        const [pool, ...searches] = await Promise.all([
          fetchBrowsePool(ctx, r.info.slug, 3),
          ...HOME_THEMES.flatMap((theme) =>
            theme.keywords.map((keyword) =>
              searchFiltered(ctx, r, keyword, theme.words),
            ),
          ),
        ]);
        const collections = HOME_THEMES.map((theme, tIdx) => {
          const fromPool = pool.filter((item) =>
            itemMatchesWords(item, theme.words),
          );
          const fromSearch = searches.slice(tIdx * 2, tIdx * 2 + 2).flat();
          return {
            key: theme.key,
            title: theme.title,
            items: dedupeItems([...fromSearch, ...fromPool]).slice(0, 12),
          };
        });
        if (collections.every((c) => c.items.length === 0)) {
          return {
            status: "api_error" as const,
            message: `Koleksi bertema belum tersedia dari ${r.info.name} saat ini.`,
            collections: [],
          };
        }
        return { status: "ok" as const, message: null, collections };
      };
      return withCatalogCache(
        ctx,
        `themed:${args.provider.toLowerCase()}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  getRecommendations: defineAction({
    description:
      "Returns Rekomendasi Untukmu for one provider: titles matched to the story themes in the viewer's own watch history and favorites (basedOn names the seed titles used); empty items with empty basedOn when nothing has been watched or favorited yet. Through the 15-minute server catalog cache keyed by the seed set, with stale fallback.",
    request: z.object({
      provider: z.string().min(1).max(40),
      forceRefresh: z.boolean().default(false),
    }),
    response: recommendationsResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [historyRows, favoriteRows] = await Promise.all([
        db
          .select()
          .from(schema.history)
          .orderBy(desc(schema.history.updatedAt))
          .limit(8),
        db
          .select()
          .from(schema.favorites)
          .orderBy(desc(schema.favorites.id))
          .limit(8),
      ]);
      const seeds = [
        ...historyRows.map((h) => ({
          provider: h.provider,
          dramaId: h.dramaId,
          title: h.title,
        })),
        ...favoriteRows.map((f) => ({
          provider: f.provider,
          dramaId: f.dramaId,
          title: f.title,
        })),
      ];
      if (seeds.length === 0) {
        return {
          status: "ok" as const,
          message: null,
          items: [],
          basedOn: [],
          stale: false,
          cachedAt: null,
        };
      }
      // Theme words the viewer's own titles carry, most frequent first.
      // `keyword` is the search phrase (several providers return
      // nothing for a single generic word); results are still filtered
      // to titles/genres carrying `word` itself.
      const themeWords: { word: string; keyword: string; count: number }[] = [
        { word: "ceo", keyword: "Istri CEO", count: 0 },
        { word: "dendam", keyword: "Balas Dendam", count: 0 },
        { word: "kontrak", keyword: "Istri Kontrak", count: 0 },
        { word: "reinkarnasi", keyword: "Reinkarnasi", count: 0 },
        { word: "terlahir kembali", keyword: "Terlahir Kembali", count: 0 },
        { word: "istri", keyword: "Istriku", count: 0 },
        { word: "suami", keyword: "Suamiku", count: 0 },
        { word: "cinta", keyword: "Cinta Terlarang", count: 0 },
        { word: "nikah", keyword: "Nikah Kontrak", count: 0 },
        { word: "mafia", keyword: "Mafia", count: 0 },
        { word: "raja", keyword: "Raja Naga", count: 0 },
        { word: "putri", keyword: "Putri", count: 0 },
        { word: "bos", keyword: "Bos Besar", count: 0 },
        { word: "kaya", keyword: "Orang Kaya", count: 0 },
        { word: "hamil", keyword: "Hamil", count: 0 },
        { word: "cerai", keyword: "Diceraikan", count: 0 },
      ];
      for (const seed of seeds) {
        const t = seed.title.toLowerCase();
        for (const tw of themeWords) {
          if (t.includes(tw.word)) tw.count += 1;
        }
      }
      const topWords = themeWords
        .filter((tw) => tw.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);
      const basedOn = [...new Set(seeds.map((s) => s.title))].slice(0, 3);
      const seedKeys = new Set(seeds.map((s) => `${s.provider}:${s.dramaId}`));
      const seedTitles = new Set(seeds.map((s) => normalizeTitle(s.title)));
      const signature = await sha256Hex(
        seeds.map((s) => `${s.provider}:${s.dramaId}`).join("|"),
      );
      const live = async (): Promise<RecommendationsPayload> => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return {
            status: "api_error" as const,
            message: r.error,
            items: [],
            basedOn,
          };
        }
        if (topWords.length === 0) {
          return { status: "ok" as const, message: null, items: [], basedOn };
        }
        const words = topWords.map((tw) => tw.word);
        const [pool, ...searches] = await Promise.all([
          fetchBrowsePool(ctx, r.info.slug, 4),
          ...topWords.map((tw) => searchFiltered(ctx, r, tw.keyword, [tw.word])),
        ]);
        const scored = dedupeItems([...searches.flat(), ...pool])
          .filter(
            (item) =>
              !seedKeys.has(`${item.provider}:${item.id}`) &&
              !seedTitles.has(normalizeTitle(item.title)) &&
              itemMatchesWords(item, words),
          )
          .map((item) => ({
            item,
            score: words.filter((w) => itemMatchesWords(item, [w])).length,
          }))
          .sort(
            (a, b) =>
              b.score - a.score ||
              (b.item.rating ?? 0) - (a.item.rating ?? 0),
          )
          .slice(0, 12)
          .map((s) => s.item);
        return { status: "ok" as const, message: null, items: scored, basedOn };
      };
      return withCatalogCache(
        ctx,
        `reco:${args.provider.toLowerCase()}:${signature.slice(0, 16)}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  searchDramas: defineAction({
    description:
      "Searches dramas by keyword on one provider, through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: z.object({
      provider: z.string().min(1).max(40),
      keyword: z.string().trim().min(1).max(100),
      page: z.number().int().min(1).max(50).default(1),
      forceRefresh: z.boolean().default(false),
    }),
    response: listResponse,
    async handler(ctx, args) {
      const live = async (): Promise<ListPayload> => {
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return {
          status: "api_error" as const,
          message: r.error,
          items: [],
          hasMore: false,
        };
      }
      const result = await fetchSearch(ctx, r, args.keyword, args.page);
      if (!result.ok) {
        return {
          status: result.kind,
          message: result.message,
          items: [],
          hasMore: false,
        };
      }
      return {
        status: "ok" as const,
        message: null,
        items: toDramaList(result.data, r.info.slug),
        hasMore: false,
      };
      };
      return withCatalogCache(
        ctx,
        `search:${args.provider.toLowerCase()}:${args.keyword.toLowerCase()}:${args.page}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  browseCatalog: defineAction({
    description:
      "Returns one page of a provider's FULL catalog for the Jelajahi/Semua Film page (hasMore plus the catalog's total title count when the provider reports it), through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: z.object({
      provider: z.string().min(1).max(40),
      page: z.number().int().min(1).max(500).default(1),
      forceRefresh: z.boolean().default(false),
    }),
    response: browseResponse,
    async handler(ctx, args) {
      // PineDrama answers from its persistent full-catalog walk (see
      // pinedramaBrowseCatalog): its responses are windows over a
      // growing stored list, so they bypass the per-page catalog cache
      // below, which would freeze a window mid-walk.
      const resolved = await resolveAdapter(ctx, args.provider);
      if (!("error" in resolved) && resolved.family === "pinedrama") {
        return pinedramaBrowseCatalog(ctx, resolved, args.page);
      }
      // iDrama answers from its own persistent tab→section walk for
      // the same reason (windows over a growing stored list).
      if (!("error" in resolved) && resolved.family === "idrama") {
        return idramaBrowseCatalog(ctx, resolved, args.page);
      }
      const live = () => fetchBrowsePageLive(ctx, args.provider, args.page);
      return withCatalogCache(
        ctx,
        `browse:${args.provider.toLowerCase()}:${args.page}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  searchAllProviders: defineAction({
    description:
      "Searches one keyword across ALL active DramaBuzz providers at once and returns the results grouped per provider (each failing provider's own error stays inside its group), through the 15-minute server catalog cache with the last stored copy (stale) served when no provider responds.",
    request: z.object({
      keyword: z.string().trim().min(1).max(100),
      forceRefresh: z.boolean().default(false),
    }),
    response: searchAllResponse,
    async handler(ctx, args) {
      const live = async (): Promise<SearchAllPayload> => {
      const dir = await fetchDirectory(ctx);
      if (!dir.ok) {
        return {
          status: dir.kind,
          message: dir.message,
          totalResults: 0,
          groups: [],
        };
      }
      type Group = {
        provider: string;
        name: string;
        status: "ok" | "not_connected" | "api_error";
        message: string | null;
        items: DramaItem[];
      };
      const groups: (Group | null)[] = dir.providers.map(() => null);
      // Fan out to every provider in parallel: sequential chunks let one
      // slow host per chunk stack up past the request limit, so the whole
      // directory is queried at once and the slowest single provider sets
      // the wait. Each provider gets a tighter budget than a
      // single-provider page (15s, 1 retry, no lang fallbacks).
      await Promise.all(
        dir.providers.map(async (info, idx) => {
            const inactive = inactiveMessage(info);
            if (inactive) {
              groups[idx] = {
                provider: info.slug,
                name: info.name,
                status: "api_error",
                message: inactive,
                items: [],
              };
              return;
            }
            const r = await resolveAdapter(ctx, info.slug);
            if ("error" in r) {
              groups[idx] = {
                provider: info.slug,
                name: info.name,
                status: "api_error",
                message: r.error,
                items: [],
              };
              return;
            }
            const result = await fetchSearch(ctx, r, args.keyword, 1, {
              timeoutMs: 15000,
              maxRetries: 1,
              fast: true,
            });
            if (!result.ok) {
              groups[idx] = {
                provider: info.slug,
                name: info.name,
                status: result.kind,
                message: result.message,
                items: [],
              };
              return;
            }
            groups[idx] = {
              provider: info.slug,
              name: info.name,
              status: "ok",
              message: null,
              items: toDramaList(result.data, info.slug).slice(0, 24),
            };
          }),
        );
      const settled = groups.filter((g): g is Group => g != null);
      const withItems = settled.filter((g) => g.items.length > 0);
      const rest = settled.filter((g) => g.items.length === 0);
      const ordered = [...withItems, ...rest];
      const totalResults = ordered.reduce((n, g) => n + g.items.length, 0);
      const anyOk = settled.some((g) => g.status === "ok");
      return {
        status: anyOk ? ("ok" as const) : ("api_error" as const),
        message: anyOk
          ? null
          : "Tidak ada provider yang merespons pencarian ini. Coba lagi sebentar.",
        totalResults,
        groups: ordered,
      };
      };
      return withCatalogCache(
        ctx,
        `searchall:${args.keyword.toLowerCase()}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  getCategories: defineAction({
    description:
      "Lists the genre categories that actually exist in one provider's catalog: PineDrama answers with its own native category list; every other provider's list is counted from the tags on its real catalog pages (the same pages Jelajahi pages through), so a shown category always has videos behind it. Through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: z.object({
      provider: z.string().min(1).max(40),
      forceRefresh: z.boolean().default(false),
    }),
    response: categoriesResponse,
    async handler(ctx, args) {
      const live = async (): Promise<CategoriesPayload> => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return { status: "api_error" as const, message: r.error, categories: [] };
        }
        if (r.family === "pinedrama") {
          const cats = await fetchPinedramaCategories(ctx, r);
          if (!cats.ok) {
            const err = errOf(cats.result);
            return { status: err.kind, message: err.message, categories: [] };
          }
          return {
            status: "ok" as const,
            message: null,
            categories: cats.list.map((c) => ({ name: c.name, count: null })),
          };
        }
        // Count tag frequencies over the provider's first catalog pages
        // (served through the same per-page cache Jelajahi uses, so this
        // is cheap after the first scan and can never disagree with the
        // catalog the genre view then filters).
        const counts = new Map<string, { name: string; count: number }>();
        let firstError: { kind: ListPayload["status"]; message: string | null } | null =
          null;
        for (let p = 1; p <= CATEGORY_SCAN_PAGES; p++) {
          const page = await withCatalogCache(
            ctx,
            `browse:${r.info.slug}:${p}`,
            false,
            () => fetchBrowsePageLive(ctx, r.info.slug, p),
          );
          if (page.status !== "ok") {
            if (p === 1) firstError = { kind: page.status, message: page.message };
            break;
          }
          for (const item of page.items) {
            for (const name of itemGenreNames(item)) {
              const key = normalizeTagName(name);
              const entry = counts.get(key);
              if (entry) entry.count += 1;
              else counts.set(key, { name, count: 1 });
            }
          }
          if (!page.hasMore) break;
        }
        if (counts.size === 0 && firstError) {
          return {
            status: firstError.kind,
            message: firstError.message,
            categories: [],
          };
        }
        const categories = [...counts.values()]
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
          .slice(0, 40);
        return { status: "ok" as const, message: null, categories };
      };
      return withCatalogCache(
        ctx,
        `categories:${args.provider.toLowerCase()}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  browseGenre: defineAction({
    description:
      "Browses one genre/category inside ONE provider and returns the matching videos: PineDrama pages its own native category endpoint; every other provider is filtered from its real catalog pages (the same pages Jelajahi uses) by the tags on each title, deduplicated by id. Page N scans the next chunk of catalog pages, so Muat Lebih Banyak keeps finding matches deeper in the catalog. Through the 15-minute server catalog cache with the last stored copy (stale) served when the provider is unreachable.",
    request: z.object({
      provider: z.string().min(1).max(40),
      genre: z.string().min(1).max(60),
      page: z.number().int().min(1).max(200).default(1),
      forceRefresh: z.boolean().default(false),
    }),
    response: listResponse,
    async handler(ctx, args) {
      const live = async (): Promise<ListPayload> => {
        const r = await resolveAdapter(ctx, args.provider);
        if ("error" in r) {
          return {
            status: "api_error" as const,
            message: r.error,
            items: [],
            hasMore: false,
          };
        }
        const wanted = normalizeTagName(args.genre);

        if (r.family === "pinedrama") {
          // PineDrama's catalog IS its genre categories: resolve the
          // category name to its id, then page that category directly
          // (19/page, ends honestly with has_more=false).
          const cats = await fetchPinedramaCategories(ctx, r);
          if (!cats.ok) {
            const err = errOf(cats.result);
            return {
              status: err.kind,
              message: err.message,
              items: [],
              hasMore: false,
            };
          }
          const cat = cats.list.find(
            (c) => normalizeTagName(c.name) === wanted,
          );
          if (!cat) {
            return {
              status: "ok" as const,
              message: null,
              items: [],
              hasMore: false,
            };
          }
          const result = await buzzFetch(
            ctx,
            r.base,
            `/category?id=${encodeURIComponent(cat.id)}&count=20&page=${args.page}&lang=id`,
            "code",
            { timeoutMs: 12000, maxRetries: 1 },
          );
          if (!result.ok) {
            const err = errOf(result);
            return {
              status: err.kind,
              message: err.message,
              items: [],
              hasMore: false,
            };
          }
          const items = toDramaList(result.data, r.info.slug);
          const rec = asRecord(result.data);
          return {
            status: "ok" as const,
            message: null,
            items,
            hasMore: rec != null && rec.has_more === true && items.length > 0,
          };
        }

        // Every other provider: scan this chunk of the provider's own
        // catalog pages (through the shared per-page cache) and keep
        // the titles whose tag list contains the wanted genre. Results
        // are deduplicated by id — DramaBox's browse feed repeats a
        // recommendation block across pages, which used to surface the
        // same title twice in one genre list.
        const matches: DramaItem[] = [];
        const seen = new Set<string>();
        let exhausted = false;
        let firstError: { kind: ListPayload["status"]; message: string | null } | null =
          null;
        const startedAt = Date.now();
        const firstPage = (args.page - 1) * GENRE_SCAN_PAGES + 1;
        for (let p = firstPage; p < firstPage + GENRE_SCAN_PAGES; p++) {
          const page = await withCatalogCache(
            ctx,
            `browse:${r.info.slug}:${p}`,
            false,
            () => fetchBrowsePageLive(ctx, r.info.slug, p),
          );
          if (page.status !== "ok") {
            if (matches.length === 0) {
              firstError = { kind: page.status, message: page.message };
            }
            break;
          }
          for (const item of page.items) {
            if (seen.has(item.id)) continue;
            if (
              itemGenreNames(item).some(
                (n) => normalizeTagName(n) === wanted,
              )
            ) {
              seen.add(item.id);
              matches.push(item);
            }
          }
          if (!page.hasMore) {
            exhausted = true;
            break;
          }
          // A slow provider must not hold the genre page hostage: stop
          // the scan here and let Muat Lebih Banyak continue it.
          if (Date.now() - startedAt > GENRE_SCAN_BUDGET_MS) break;
        }
        if (matches.length === 0 && firstError) {
          return {
            status: firstError.kind,
            message: firstError.message,
            items: [],
            hasMore: false,
          };
        }
        return {
          status: "ok" as const,
          message: null,
          items: matches,
          hasMore: !exhausted,
        };
      };
      return withCatalogCache(
        ctx,
        `genre:${args.provider.toLowerCase()}:${args.genre.toLowerCase()}:${args.page}`,
        args.forceRefresh,
        live,
      );
    },
  }),

  getDramaDetail: defineAction({
    description:
      "Fetches one drama's full detail (synopsis, genre, episode count) from its DramaBuzz platform API.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
    }),
    response: z.object({
      status: catalogStatus,
      message: z.string().nullable(),
      drama: z
        .object({
          id: z.string(),
          provider: z.string(),
          title: z.string(),
          cover: z.string().nullable(),
          synopsis: z.string().nullable(),
          genre: z.string().nullable(),
          language: z.string().nullable(),
          rating: z.number().nullable(),
          episodes: z.number().nullable(),
          year: z.number().nullable(),
          status: z.string().nullable(),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, drama: null };
      }
      if (r.family === "idrama") {
        // iDrama's /drama endpoint answers 参数错误 for every id and
        // variation (verified live 2026-12-06) — the detail is
        // synthesized from the title's own catalog record instead.
        const rec = await resolveIdramaRecord(ctx, r, args.dramaId, "meta");
        const base = rec ? anyItemToDrama(rec, r.info.slug) : null;
        if (!rec || !base) {
          return {
            status: "api_error" as const,
            message: `Detail drama tidak ditemukan di ${r.info.name}. Buka judul ini dari Beranda, Jelajahi, atau Pencarian iDrama supaya datanya termuat.`,
            drama: null,
          };
        }
        return {
          status: "ok" as const,
          message: null,
          drama: {
            ...base,
            synopsis: firstString(rec, [
              "introduction",
              "desc",
              "synopsis",
              "summary",
              "description",
            ]),
            year: null,
            status: null,
          },
        };
      }
      const id = encodeURIComponent(args.dramaId);
      let result: ApiResult;
      if (r.family === "shortmax") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/v1/detail/${id}?lang=id`,
          "code",
        );
      } else if (r.family === "goodshort") {
        result = await buzzFetch(ctx, r.base, `/book/${id}?lang=in`, "code");
      } else if (r.family === "netshort") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/drama/${id}?lang=in`,
          "both",
        );
      } else if (r.family === "dramawave") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/drama/${id}?lang=in`,
          "both",
        );
      } else if (r.family === "reelshort") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/detail/${id}?lang=in`,
          "both",
        );
      } else if (r.family === "flextv") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/drama/detail?series_id=${id}`,
          "both",
        );
      } else if (r.family === "pinedrama") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/detail?id=${id}&lang=id`,
          "code",
        );
      } else if (BESPOKE_FAMILIES.has(r.family)) {
        const detailPaths: Partial<Record<Family, { path: string; auth: AuthStyle }>> = {
          melolo: { path: `/api/detail/${id}?lang=id`, auth: "code" },
          starshort: { path: `/api/starshort/show/${id}?locale=id`, auth: "code" },
          freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
          fundrama: { path: `/api/fundrama/drama/${id}`, auth: "code" },
          microdrama: { path: `/api/microdrama/drama/${id}?lang=id`, auth: "code" },
          dotdrama: { path: `/api/drama/${id}?lang=id`, auth: "both" },
          dramabite: { path: `/drama/${id}?lang=id`, auth: "both" },
          cubetv: { path: `/api/detail/${id}?lang=id`, auth: "both" },
          flareflow: { path: `/api/detail?lang=id&id=${id}`, auth: "code" },
          serialplus: { path: `/api/detail?id=${id}&lang=id`, auth: "code" },
          reelife: { path: `/api/v1/book/${id}?lang=id`, auth: "both" },
          topdrama: { path: `/dramas/${id}?lang=id`, auth: "xtoken" },
          zebrashort: { path: `/dramas/${id}`, auth: "xtoken" },
          velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
          vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
          flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
          reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
          happyshort: { path: `/api/hs/detail?id=${id}&lang=id`, auth: "both" },
          stardusttv: { path: `/video/summary-info?vid=${id}&lang=id_ID`, auth: "both" },
          storyreel: { path: `/api/v1/detail/${id}?lang=id`, auth: "both" },
          raptdrama: { path: `/api/raptdrama/detail?id=${id}`, auth: "both" },
        };
        const spec = detailPaths[r.family];
        if (spec) {
          result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
        } else if (
          r.family === "rapidtv" ||
          r.family === "shortswave" ||
          r.family === "moboreels"
        ) {
          // These three document no usable detail record for a catalog
          // id (RapidTV's detail answers null for its own list ids,
          // ShortsWave has no detail endpoint, MoboReels' detail carries
          // only episodes): the detail is assembled from the provider's
          // own list record for the id.
          const listPath =
            r.family === "rapidtv"
              ? `/api/drama/list?lang=id&page=1&limit=50`
              : r.family === "shortswave"
                ? `/api/all?page=1&size=50&lang=id`
                : `/api/v1/series?lang=id`;
          const auth: AuthStyle = r.family === "shortswave" || r.family === "moboreels" ? "code" : "both";
          let found: Record<string, unknown> | null = null;
          for (let page = 1; page <= 4 && !found; page++) {
            const path =
              page === 1
                ? listPath
                : listPath.replace("page=1", `page=${page}`);
            const list = await buzzFetch(ctx, r.base, path, auth);
            if (!list.ok) {
              if (page === 1) {
                return {
                  status: list.kind,
                  message: list.message,
                  drama: null,
                };
              }
              break;
            }
            const items = deepItems(list.data);
            if (items.length === 0) break;
            for (const item of items) {
              const mapped = anyItemToDrama(item, r.info.slug);
              if (mapped && mapped.id === args.dramaId) {
                found = asRecord(item);
                break;
              }
            }
          }
          if (!found) {
            return {
              status: "api_error" as const,
              message: `Detail drama tidak ditemukan di ${r.info.name}.`,
              drama: null,
            };
          }
          const base = anyItemToDrama(found, r.info.slug);
          if (!base) {
            return {
              status: "api_error" as const,
              message: `Detail drama tidak ditemukan di ${r.info.name}.`,
              drama: null,
            };
          }
          let episodes = base.episodes;
          if (r.family === "moboreels") {
            const det = await buzzFetch(
              ctx,
              r.base,
              `/api/v1/series/${id}`,
              "code",
            );
            if (det.ok) {
              const drec = asRecord(det.data);
              const inner = drec ? asRecord(drec.data) : null;
              episodes =
                (inner ? toNumber(inner.totalEpisodes) : null) ?? episodes;
            }
          }
          return {
            status: "ok" as const,
            message: null,
            drama: {
              ...base,
              episodes,
              synopsis: firstString(found, [
                "introduction",
                "desc",
                "synopsis",
                "summary",
                "description",
                "introduce",
                "dentra",
                "dwill",
                "dtas",
              ]),
              year: null,
              status: null,
            },
          };
        } else {
          result = await uniformFetch(ctx, r, "detail", {
            bookId: args.dramaId,
          });
        }
      } else {
        result = await uniformFetch(ctx, r, "detail", { bookId: args.dramaId });
      }
      if (!result.ok) {
        return { status: result.kind, message: result.message, drama: null };
      }
      // Unwrap the envelope ({data}, {data.info}, {rows}, {video}, …)
      // down to the book record.
      const node = Array.isArray(result.data)
        ? result.data[0]
        : result.data;
      const rec = findBookRecord(node);
      if (!rec) {
        return {
          status: "api_error" as const,
          message: `Detail drama tidak ditemukan di ${r.info.name}.`,
          drama: null,
        };
      }
      const withId =
        rec.bookId == null &&
        rec.id == null &&
        rec.playlet_id == null &&
        rec.shortPlayId == null
          ? { ...rec, bookId: args.dramaId }
          : rec;
      const base = anyItemToDrama(withId, r.info.slug);
      if (!base) {
        return {
          status: "api_error" as const,
          message: `Detail drama tidak ditemukan di ${r.info.name}.`,
          drama: null,
        };
      }
      return {
        status: "ok" as const,
        message: null,
        drama: {
          ...base,
          synopsis: firstString(rec, [
            "introduction",
            "desc",
            "synopsis",
            "summary",
            "description",
            "introduce",
            "intro",
            "dentra",
            "dwill",
            "dtas",
          ]),
          year: null,
          status: null,
        },
      };
    },
  }),

  getEpisodes: defineAction({
    description: "Lists the episodes of one drama from its DramaBuzz platform API.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      page: z.number().int().min(1).max(100).default(1),
      // Logged-in member session: the `subscribed` flag then follows that
      // member's own subscription status.
      memberToken: z.string().min(1).max(200).optional(),
    }),
    response: z.object({
      status: catalogStatus,
      message: z.string().nullable(),
      episodes: z.array(
        z.object({
          number: z.number(),
          title: z.string().nullable(),
          thumbnail: z.string().nullable(),
          duration: z.string().nullable(),
          locked: z.boolean(),
        }),
      ),
      totalEpisodes: z.number().nullable(),
      freePreviewEpisodes: z.number(),
      subscribed: z.boolean(),
      // Provider-specific honest note about the episode list (RapidTV:
      // only Episode 1 is available there); null for providers with
      // ordinary complete episode lists.
      note: z.string().nullable(),
      // When a PROVIDER itself locks episodes from this number on
      // (iDrama: episode 2+, locked at the provider — the site's
      // subscription cannot open them), the first such episode number
      // and the plain-language explanation to show; null elsewhere.
      providerLockedFrom: z.number().nullable(),
      providerLockMessage: z.string().nullable(),
      // The same title complete on another provider, when this
      // provider only has part of it (RapidTV / iDrama); null when
      // this provider is complete or no complete copy was found.
      alternateProvider: alternateProvider.nullable(),
    }),
    async handler(ctx, args) {
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      const base = {
        totalEpisodes: null as number | null,
        freePreviewEpisodes: FREE_PREVIEW_EPISODES,
        subscribed,
        note: null as string | null,
        providerLockedFrom: null as number | null,
        providerLockMessage: null as string | null,
        alternateProvider: null as AlternateProvider | null,
      };
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, episodes: [], ...base };
      }
      const id = encodeURIComponent(args.dramaId);
      let result: ApiResult;
      if (r.family === "shortmax") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/v1/alleps/${id}?lang=id`,
          "code",
        );
      } else if (r.family === "goodshort") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/chapters/${id}?lang=in`,
          "code",
        );
      } else if (r.family === "netshort" || r.family === "dramawave") {
        // Both expose the episode list inside the drama detail payload.
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/drama/${id}?lang=in`,
          "both",
        );
      } else if (r.family === "reelshort") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/allepisodes/${id}?lang=in`,
          "both",
        );
      } else if (r.family === "flextv") {
        result = await buzzFetch(
          ctx,
          r.base,
          `/api/allepisodes?id=${id}`,
          "both",
        );
      } else if (r.family === "pinedrama") {
        // PineDrama has no episode-list endpoint; the list (or at least
        // the count) lives in the /detail payload.
        result = await buzzFetch(
          ctx,
          r.base,
          `/detail?id=${id}&lang=id`,
          "code",
        );
      } else if (r.family === "idrama") {
        // No episode list exists anywhere in iDrama's payloads: the
        // list is synthesized 1..current_count from the title's
        // catalog record. Only episode 1 carries a stream (in the
        // record itself); episodes 2+ are locked at the provider
        // (coins) for everyone, subscribers included — expressed via
        // providerLockedFrom / providerLockMessage, NOT the site's
        // subscription lock.
        const rec = await resolveIdramaRecord(ctx, r, args.dramaId, "meta");
        const mapped = rec ? anyItemToDrama(rec, r.info.slug) : null;
        const count = mapped?.episodes ?? null;
        if (!rec || !mapped || count == null || count <= 0) {
          return {
            status: "api_error" as const,
            message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
            episodes: [],
            ...base,
          };
        }
        const rpe = asRecord(rec.read_progress_episode);
        const ep1Seconds = rpe ? toNumber(rpe.duration) : null;
        const episodes = Array.from({ length: count }, (_, i) => ({
          number: i + 1,
          title: null as string | null,
          thumbnail:
            i === 0 && rpe ? firstString(rpe, ["episode_cover"]) : null,
          duration:
            i === 0 && ep1Seconds != null && ep1Seconds > 0
              ? `${Math.floor(ep1Seconds / 60)}:${String(Math.floor(ep1Seconds % 60)).padStart(2, "0")}`
              : null,
          locked: i >= 1,
        }));
        // Only Episode 1 plays here — offer the same title complete on
        // another provider when an exact-title copy exists there.
        const alternate = await findAlternateByTitle(
          ctx,
          mapped.title,
          r.info.slug,
          `alternate:idrama:${args.dramaId}`,
        );
        return {
          status: "ok" as const,
          message: null,
          episodes,
          totalEpisodes: count,
          freePreviewEpisodes: FREE_PREVIEW_EPISODES,
          subscribed,
          note: null,
          providerLockedFrom: 2,
          providerLockMessage: IDRAMA_LOCK_MESSAGE,
          alternateProvider: alternate,
        };
      } else if (BESPOKE_FAMILIES.has(r.family)) {
        const episodePaths: Partial<
          Record<Family, { path: string; auth: AuthStyle }>
        > = {
          melolo: { path: `/api/detail/${id}?lang=id`, auth: "code" },
          starshort: {
            path: `/api/starshort/show/${id}/episodes?locale=id`,
            auth: "code",
          },
          freereels: { path: `/api/freereels/drama/${id}?lang=id`, auth: "both" },
          fundrama: {
            path: `/api/fundrama/drama/${id}/episodes?lang=id`,
            auth: "code",
          },
          dramabite: { path: `/episodes/${id}?lang=id`, auth: "both" },
          cubetv: { path: `/api/episodes/${id}?lang=id`, auth: "both" },
          flareflow: { path: `/api/episodes?lang=id&id=${id}`, auth: "code" },
          serialplus: { path: `/api/episodes?id=${id}&lang=id`, auth: "code" },
          shortswave: {
            path: `/api/drama/${id}/episodes?lang=id`,
            auth: "code",
          },
          reelife: {
            path: `/api/v1/book/${id}/chapters?lang=id`,
            auth: "both",
          },
          topdrama: { path: `/dramas/${id}/all-episodes?lang=id`, auth: "xtoken" },
          zebrashort: { path: `/dramas/${id}/episodes`, auth: "xtoken" },
          velolo: { path: `/drama/${id}?lang=id`, auth: "both" },
          vigloo: { path: `/api/drama/${id}?lang=id`, auth: "xtoken" },
          flickreels: { path: `/batchload/${id}?lang=en`, auth: "both" },
          reelbuzz: { path: `/api/drama/detail?id=${id}`, auth: "code" },
          happyshort: { path: `/api/hs/episodes?id=${id}&lang=id`, auth: "both" },
          stardusttv: {
            path: `/video/episodes?vid=${id}&lang=id_ID`,
            auth: "both",
          },
          storyreel: { path: `/api/v1/alleps/${id}?lang=id`, auth: "both" },
          moboreels: { path: `/api/v1/series/${id}`, auth: "code" },
          raptdrama: { path: `/api/raptdrama/episodes?id=${id}`, auth: "both" },
        };
        const spec = episodePaths[r.family];
        if (spec) {
          result = await buzzFetch(ctx, mediaBase(r), spec.path, spec.auth);
        } else if (r.family === "rapidtv") {
          // RapidTV's catalog record carries ONE direct video per title
          // (fbeer — see fetchEpisodeMedia) and no per-episode videos.
          // What that video IS was settled live on 2026-12-08: RapidTV
          // catalog ids are the same ids as FunDrama's shared catalog,
          // and the single RapidTV video file is byte-identical to
          // FunDrama's Episode 1 file for the same id (checked on two
          // titles; durations 1:38-2:41 — one episode, not the full
          // drama and not a trailer). So it is presented plainly as
          // Episode 1, with a simple note and a verified "watch it
          // complete on FunDrama" alternate (same id, real episode
          // count fetched from FunDrama's own episode list).
          const record = await findRapidTvListRecord(ctx, r, args.dramaId);
          const video = record ? extractRapidTvTitleVideo(record) : null;
          if (!record || !video) {
            return {
              status: "api_error" as const,
              message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
              episodes: [],
              ...base,
            };
          }
          const mapped = anyItemToDrama(record, r.info.slug);
          const secs = video.durationSeconds;
          let alternate: AlternateProvider | null = null;
          try {
            const alt = await resolveAdapter(ctx, "fundrama");
            if (!("error" in alt)) {
              const epsRes = await buzzFetch(
                ctx,
                mediaBase(alt),
                `/api/fundrama/drama/${id}/episodes?lang=id`,
                "code",
                { timeoutMs: 12000, maxRetries: 0 },
              );
              if (epsRes.ok) {
                const count = parseEpisodes(epsRes.data).length;
                if (count > 1) {
                  alternate = {
                    provider: "fundrama",
                    name: alt.info.name,
                    dramaId: args.dramaId,
                    title: mapped?.title ?? args.dramaId,
                    cover: mapped?.cover ?? null,
                    episodes: count,
                  };
                }
              }
            }
          } catch {
            alternate = null;
          }
          return {
            status: "ok" as const,
            message: null,
            episodes: [
              {
                number: 1,
                title: "Episode 1",
                thumbnail: mapped?.cover ?? null,
                duration:
                  secs != null && secs > 0
                    ? `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`
                    : null,
                locked: false,
              },
            ],
            totalEpisodes: 1,
            freePreviewEpisodes: FREE_PREVIEW_EPISODES,
            subscribed,
            providerLockedFrom: null,
            providerLockMessage: null,
            alternateProvider: alternate,
            note: alternate
              ? `Di RapidTV, judul ini hanya bisa ditonton Episode 1-nya saja. Mau lanjut sampai tamat? Tonton judul yang sama di ${alternate.name} — di sana episodenya lengkap (${alternate.episodes} episode).`
              : "Di RapidTV, judul ini hanya bisa ditonton Episode 1-nya saja.",
          };
        } else {
          // microdrama / dotdrama expose no episode-list endpoint:
          // the list is built from the episode count their detail
          // records carry (playback resolves each number through the
          // per-episode endpoint, like PineDrama).
          let count: number | null = null;
          if (r.family === "microdrama") {
            const det = await buzzFetch(
              ctx,
              r.base,
              `/api/microdrama/drama/${id}?lang=id`,
              "code",
            );
            if (!det.ok) {
              return {
                status: det.kind,
                message: det.message,
                episodes: [],
                ...base,
              };
            }
            const rec = findBookRecord(det.data);
            count = rec
              ? (toNumber(rec.total_episodes) ??
                toNumber(rec.totalEpisodes) ??
                toNumber(rec.episodes))
              : null;
          } else if (r.family === "dotdrama") {
            const det = await buzzFetch(
              ctx,
              r.base,
              `/api/drama/${id}?lang=id`,
              "both",
            );
            if (!det.ok) {
              return {
                status: det.kind,
                message: det.message,
                episodes: [],
                ...base,
              };
            }
            const rec = findBookRecord(det.data);
            count = rec
              ? (toNumber(rec.ewood) ??
                toNumber(rec.total_episodes) ??
                toNumber(rec.episodes))
              : null;
          }
          if (count == null || count <= 0) {
            return {
              status: "api_error" as const,
              message: `Daftar episode tidak ditemukan di ${r.info.name}.`,
              episodes: [],
              ...base,
            };
          }
          return {
            status: "ok" as const,
            message: null,
            episodes: Array.from({ length: count }, (_, i) => ({
              number: i + 1,
              title: null,
              thumbnail: null,
              duration: null,
              locked: false,
            })),
            totalEpisodes: count,
            freePreviewEpisodes: FREE_PREVIEW_EPISODES,
            subscribed,
            note: null,
            providerLockedFrom: null,
            providerLockMessage: null,
            alternateProvider: null,
          };
        }
      } else {
        result = await uniformFetch(ctx, r, "allepisode", {
          bookId: args.dramaId,
        });
      }
      if (!result.ok) {
        return {
          status: result.kind,
          message: result.message,
          episodes: [],
          ...base,
        };
      }
      if (r.family === "pinedrama") {
        let episodes = parseEpisodes(result.data).map((e) => ({
          number: e.number,
          title: e.title,
          thumbnail: e.thumbnail,
          duration: e.duration,
          // A provider's own paywall flag must never lock the site's
          // free preview (episodes 1–2): HappyShort flags EVERY episode
          // locked, including episode 1, even though its play endpoint
          // serves them. Playback authorization is the site's own gate
          // in getPlayUrl (episode number + subscription), so the flag
          // only counts past the free preview.
          locked: e.locked && e.number > FREE_PREVIEW_EPISODES,
        }));
        if (episodes.length === 0) {
          // No list embedded: the detail record's own episode count
          // defines the list; /episode resolves each number on play.
          let node: unknown = result.data;
          for (let i = 0; i < 3; i++) {
            const rec = asRecord(node);
            if (!rec) break;
            if (rec.data != null && typeof rec.data === "object") {
              node = rec.data;
              continue;
            }
            break;
          }
          const rec = asRecord(node);
          const total = rec
            ? (toNumber(rec.total_episodes) ??
              toNumber(rec.totalEpisodes) ??
              toNumber(rec.episodes))
            : null;
          if (total != null && total > 0) {
            episodes = Array.from({ length: total }, (_, i) => ({
              number: i + 1,
              title: null,
              thumbnail: null,
              duration: null,
              locked: false,
            }));
          }
        }
        return {
          status: "ok" as const,
          message: null,
          episodes,
          totalEpisodes: episodes.length || null,
          freePreviewEpisodes: FREE_PREVIEW_EPISODES,
          subscribed,
          note: null,
          providerLockedFrom: null,
          providerLockMessage: null,
          alternateProvider: null,
        };
      }
      let episodes = parseEpisodes(result.data).map((e) => ({
        number: e.number,
        title: e.title,
        thumbnail: e.thumbnail,
        duration: e.duration,
        // Same free-preview guard as the PineDrama branch above.
        locked: e.locked && e.number > FREE_PREVIEW_EPISODES,
      }));
      if (episodes.length === 0) {
        // Beberapa provider menjawab sukses tetapi daftar episodenya
        // kosong/tidak terbaca, padahal payload yang sama membawa
        // jumlah episode judul ini. Susun daftar 1..jumlah dari angka
        // provider itu sendiri (pemutaran tetap menyelesaikan tiap
        // nomor lewat endpoint episode) supaya episode tetap tampil —
        // dan mode Film Utuh tahu kapan tamat — alih-alih halaman kosong.
        const rec = findBookRecord(result.data);
        const mapped = rec ? anyItemToDrama(rec, r.info.slug) : null;
        const total =
          mapped?.episodes ??
          (rec
            ? (toNumber(rec.total_episodes) ??
              toNumber(rec.totalEpisodes) ??
              toNumber(rec.episode_count) ??
              toNumber(rec.episodes))
            : null);
        if (total != null && total > 0 && total <= 10000) {
          episodes = Array.from({ length: total }, (_, i) => ({
            number: i + 1,
            title: null,
            thumbnail: null,
            duration: null,
            locked: false,
          }));
        }
      }
      return {
        status: "ok" as const,
        message: null,
        episodes,
        totalEpisodes: episodes.length || null,
        freePreviewEpisodes: FREE_PREVIEW_EPISODES,
        subscribed,
        note: null,
        providerLockedFrom: null,
        providerLockMessage: null,
        alternateProvider: null,
      };
    },
  }),

  getPlayUrl: defineAction({
    description:
      "Resolves the playable stream for one episode server-side, plus the subtitle languages and audio languages the provider offers for it and a downloadable file when one exists. Also opens a media session: the player fetches every stream byte through this server (proxyMediaSegment / prepareMediaFile / prepareNativePlaylist), never from the provider host directly. Episodes past the free preview require an active Rp35.000/month subscription.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      episode: z.number().int().min(1).max(10000),
      // The viewer's browser HEVC/H.265 decode capability, when the
      // client measured it. Providers whose best rendition is HEVC
      // with an H.264 alternative (iDrama) use it to serve a
      // rendition the browser can actually play.
      supportsHevc: z.boolean().optional(),
      // Logged-in member session: playback past the free preview follows
      // that member's own subscription status.
      memberToken: z.string().min(1).max(200).optional(),
      // Mode Film Utuh (tanpa episode, menyambung dari awal sampai
      // tamat): khusus member aktif sejak bagian pertama — episode
      // gratis 1-2 tidak berlaku di mode ini.
      fullMovie: z.boolean().optional(),
    }),
    response: z.object({
      status: z.enum(["ok", "not_connected", "api_error", "locked"]),
      message: z.string().nullable(),
      streamUrl: z.string().nullable(),
      streamKind: z.enum(["hls", "file"]),
      qualities: z.array(z.string()),
      subtitles: z.array(z.object({ lang: z.string(), label: z.string() })),
      audioLanguages: z.array(z.object({ code: z.string(), name: z.string() })),
      downloadUrl: z.string().nullable(),
      downloadKind: z.enum(["mp4", "hls"]).nullable(),
      mediaSession: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const empty = {
        streamUrl: null,
        streamKind: "file" as const,
        qualities: [] as string[],
        subtitles: [] as { lang: string; label: string }[],
        audioLanguages: [] as { code: string; name: string }[],
        downloadUrl: null,
        downloadKind: null,
        mediaSession: null,
      };
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (
        !subscribed &&
        (args.fullMovie === true || args.episode > FREE_PREVIEW_EPISODES)
      ) {
        return {
          status: "locked" as const,
          message:
            args.fullMovie === true
              ? "Film Utuh (tanpa episode, dari awal sampai tamat) khusus member aktif. Langganan Rp35.000/bulan untuk membuka mode ini."
              : "Episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk nonton semua episode.",
          ...empty,
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, ...empty };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode, {
        supportsHevc: args.supportsHevc,
      });
      if (!result.ok) {
        return { status: result.kind, message: result.message, ...empty };
      }
      const media = result.media;
      const [audioLanguages, detectedKind] = await Promise.all([
        fetchHlsAudioLanguages(media.streamUrl),
        detectStreamKind(media.streamUrl),
      ]);
      // A stream flagged for server-side transcoding is played as a
      // prepared file (prepareMediaFile), never through the HLS
      // proxy — the viewer's browser cannot decode the original.
      const streamKind = media.hlsPrepareKey ? "file" : detectedKind;
      return {
        status: "ok" as const,
        message: null,
        streamUrl: media.streamUrl,
        streamKind,
        qualities: media.qualities,
        subtitles: media.subtitles.map((s) => ({ lang: s.lang, label: s.label })),
        audioLanguages,
        downloadUrl: media.downloadUrl,
        downloadKind: media.downloadKind,
        mediaSession: createMediaSession(media),
      };
    },
  }),

  getSubtitleTrack: defineAction({
    description:
      "Fetches one episode subtitle track in the requested language from the provider and returns it converted to WebVTT, ready for the player's subtitle track. Same subscription gate as playback.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      episode: z.number().int().min(1).max(10000),
      lang: z.string().min(1).max(40),
      memberToken: z.string().min(1).max(200).optional(),
      // Mode Film Utuh: subtitle ikut khusus member, sama seperti putar.
      fullMovie: z.boolean().optional(),
    }),
    response: z.object({
      status: z.enum(["ok", "not_connected", "api_error", "locked"]),
      message: z.string().nullable(),
      vtt: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (
        !subscribed &&
        (args.fullMovie === true || args.episode > FREE_PREVIEW_EPISODES)
      ) {
        return {
          status: "locked" as const,
          message:
            "Subtitle episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk membuka semua episode.",
          vtt: null,
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, vtt: null };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode);
      if (!result.ok) {
        return { status: result.kind, message: result.message, vtt: null };
      }
      const track =
        result.media.subtitles.find((s) => s.lang === args.lang) ??
        result.media.subtitles.find(
          (s) => langPrimary(s.lang) === langPrimary(args.lang),
        );
      if (!track) {
        return {
          status: "api_error" as const,
          message: `Subtitle bahasa ${args.lang} tidak tersedia untuk episode ini.`,
          vtt: null,
        };
      }
      let res: Response;
      try {
        res = await fetch(track.url, {
          headers: { "User-Agent": BROWSER_UA, Accept: "text/vtt, text/plain, */*" },
          signal: AbortSignal.timeout(20000),
        });
      } catch {
        return {
          status: "api_error" as const,
          message: "Tidak bisa mengambil file subtitle dari provider. Coba lagi.",
          vtt: null,
        };
      }
      if (!res.ok) {
        return {
          status: "api_error" as const,
          message: `Provider membalas HTTP ${res.status} saat mengambil subtitle.`,
          vtt: null,
        };
      }
      const raw = await res.text();
      return { status: "ok" as const, message: null, vtt: subtitleToVtt(raw) };
    },
  }),

  getDownloadInfo: defineAction({
    description:
      "Resolves the downloadable file for one episode server-side and opens a media session for it: prepareMediaFile (direct MP4) or prepareHlsDownload (HLS) then produce the actual file on this server, and the browser downloads it from here. Episodes past the free preview require an active Rp35.000/month subscription.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      episode: z.number().int().min(1).max(10000),
      memberToken: z.string().min(1).max(200).optional(),
    }),
    response: z.object({
      status: z.enum(["ok", "not_connected", "api_error", "locked"]),
      message: z.string().nullable(),
      downloadUrl: z.string().nullable(),
      downloadKind: z.enum(["mp4", "hls"]).nullable(),
      streamUrl: z.string().nullable(),
      mediaSession: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const empty = {
        downloadUrl: null,
        downloadKind: null,
        streamUrl: null,
        mediaSession: null,
      };
      const subscribed = await hasActiveSubscription(ctx, args.memberToken);
      if (!subscribed && args.episode > FREE_PREVIEW_EPISODES) {
        return {
          status: "locked" as const,
          message:
            "Download episode ini khusus pelanggan. Langganan Rp35.000/bulan untuk mengunduh semua episode.",
          ...empty,
        };
      }
      const r = await resolveAdapter(ctx, args.provider);
      if ("error" in r) {
        return { status: "api_error" as const, message: r.error, ...empty };
      }
      const result = await fetchEpisodeMedia(ctx, r, args.dramaId, args.episode);
      if (!result.ok) {
        return { status: result.kind, message: result.message, ...empty };
      }
      return {
        status: "ok" as const,
        message: null,
        downloadUrl: result.media.downloadUrl,
        downloadKind: result.media.downloadKind,
        streamUrl: result.media.streamUrl,
        mediaSession: createMediaSession(result.media),
      };
    },
  }),

  proxyMediaSegment: defineAction({
    description:
      "Proxies ONE media fetch (HLS playlist, segment, key, or rendition) for an active media session: the server fetches the provider URL itself and returns the bytes as base64, so the browser only ever talks to this server. Only the session's own stream/download URLs — and URLs its playlists reference — may be fetched.",
    request: z.object({
      session: z.string().min(1).max(64),
      url: z.string().min(1).max(3000),
    }),
    response: z.object({
      status: z.enum(["ok", "api_error"]),
      message: z.string().nullable(),
      contentType: z.string().nullable(),
      dataBase64: z.string().nullable(),
    }),
    async handler(_ctx, args) {
      const failed = (message: string) => ({
        status: "api_error" as const,
        message,
        contentType: null,
        dataBase64: null,
      });
      const session = getMediaSession(args.session);
      if (!session) {
        return failed(
          "Sesi putar sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.",
        );
      }
      if (!session.allowed.has(args.url)) {
        return failed("URL media tidak dikenali untuk sesi ini.");
      }
      try {
        const fetched = await fetchMediaBytes(args.url, 20000, PROXY_MAX_BYTES);
        if (isPlaylistBytes(fetched)) {
          // Register everything this playlist references so the follow-up
          // segment/key/rendition requests validate against the session.
          const text = new TextDecoder().decode(fetched.bytes);
          for (const child of playlistChildUrls(text, args.url)) {
            session.allowed.add(child);
          }
        }
        return {
          status: "ok" as const,
          message: null,
          contentType: fetched.contentType || null,
          dataBase64: bytesToBase64(fetched.bytes),
        };
      } catch (e) {
        return failed(
          e instanceof Error
            ? `Server tidak bisa mengambil data dari provider. ${e.message}`
            : "Server tidak bisa mengambil data dari provider. Coba lagi.",
        );
      }
    },
  }),

  prepareMediaFile: defineAction({
    description:
      "Copies the direct media file (MP4) of a media session's episode from the provider into this site's own storage, server-side, and returns its URL here. Files a phone browser cannot decode are prepared first: CENC-encrypted files are decrypted with the content key the provider supplied (Melolo), and HEVC video is transcoded to H.264. A session whose stream is an HLS playlist the viewer's browser cannot decode (iDrama HEVC) is prepared from the playlist instead: the host's ffmpeg ingests it (AES-128 segments included) and transcodes it to an H.264 file. Preparation advances in bounded slices (a full prepare can take 30–90 s, longer than one action request may live): each call does one slice and answers 'preparing' until the file is stored, when it answers 'ok' with the file URL on this server — never the provider host. The client polls this same action; slices resume across calls and across sessions for the same episode.",
    privileged: [
      Privileged.mediaJobStart,
      Privileged.mediaJobAppend,
      Privileged.mediaJobProcessStart,
      Privileged.mediaJobPlaylistStart,
      Privileged.mediaJobStatus,
      Privileged.mediaJobRead,
      Privileged.mediaJobFinish,
    ],
    request: z.object({ session: z.string().min(1).max(64) }),
    response: z.object({
      status: z.enum(["ok", "preparing", "api_error"]),
      message: z.string().nullable(),
      fileUrl: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error" as const,
          message:
            "Sesi media sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.",
          fileUrl: null,
        };
      }
      // Sessions whose stream is an undecodable HLS playlist (iDrama
      // HEVC for a non-HEVC browser) prepare from the playlist
      // instead of from a direct file.
      const outcome = session.hlsPrepareKey
        ? await advanceHlsTranscodePrepare(ctx, session)
        : await advanceFilePrepare(
            ctx,
            session.downloadUrl ?? session.streamUrl,
            session.contentKey,
          );
      if (outcome.status === "ok") {
        return { status: "ok" as const, message: null, fileUrl: outcome.fileUrl };
      }
      if (outcome.status === "preparing") {
        return { status: "preparing" as const, message: null, fileUrl: null };
      }
      return {
        status: "api_error" as const,
        message: `Server tidak bisa menyiapkan file video. ${outcome.message}`,
        fileUrl: null,
      };
    },
  }),

  prepareHlsDownload: defineAction({
    description:
      "Assembles a media session's HLS episode into ONE downloadable file on the server (highest-bandwidth variant, all segments concatenated in playlist order) and returns its URL on this site, so the browser downloads a single file from here instead of fetching segments from the provider. Assembly advances in bounded slices — each call appends the next segments to a host-side job and answers 'preparing' until the file is stored, when it answers 'ok'; the client polls this same action and slices resume across calls and sessions for the same episode.",
    privileged: [
      Privileged.mediaJobStart,
      Privileged.mediaJobAppend,
      Privileged.mediaJobFinalizeCopy,
      Privileged.mediaJobRead,
      Privileged.mediaJobFinish,
    ],
    request: z.object({ session: z.string().min(1).max(64) }),
    response: z.object({
      status: z.enum(["ok", "preparing", "api_error"]),
      message: z.string().nullable(),
      fileUrl: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error" as const,
          message:
            "Sesi unduhan sudah kedaluwarsa. Buka ulang episode ini lalu coba lagi.",
          fileUrl: null,
        };
      }
      const outcome = await advanceHlsDownload(ctx, session);
      if (outcome.status === "ok") {
        return { status: "ok" as const, message: null, fileUrl: outcome.fileUrl };
      }
      if (outcome.status === "preparing") {
        return { status: "preparing" as const, message: null, fileUrl: null };
      }
      return {
        status: "api_error" as const,
        message: `Server tidak bisa menyiapkan unduhan. ${outcome.message}`,
        fileUrl: null,
      };
    },
  }),

  prepareNativePlaylist: defineAction({
    description:
      "Prepares an HLS stream for browsers without MSE (native HLS only): copies every segment into this site's own storage and returns a rewritten playlist URL on this server whose entries point at those copies, so native playback never contacts the provider host either. Works in bounded slices like prepareMediaFile (copied segments persist between calls): answers 'preparing' until the playlist is stored, then 'ok'.",
    request: z.object({ session: z.string().min(1).max(64) }),
    response: z.object({
      status: z.enum(["ok", "preparing", "api_error"]),
      message: z.string().nullable(),
      fileUrl: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const session = getMediaSession(args.session);
      if (!session) {
        return {
          status: "api_error" as const,
          message:
            "Sesi putar sudah kedaluwarsa. Muat ulang episode ini lalu coba lagi.",
          fileUrl: null,
        };
      }
      try {
        const fileUrl = await buildNativePlaylist(ctx, session);
        if (fileUrl === null) {
          return { status: "preparing" as const, message: null, fileUrl: null };
        }
        return { status: "ok" as const, message: null, fileUrl };
      } catch (e) {
        return {
          status: "api_error" as const,
          message:
            e instanceof Error
              ? `Server tidak bisa menyiapkan stream. ${e.message}`
              : "Server tidak bisa menyiapkan stream. Coba lagi sebentar.",
          fileUrl: null,
        };
      }
    },
  }),


  getSubscription: defineAction({
    description:
      "Returns the logged-in member's own subscription state (none, pending, active with days left, or expired). Without a valid member token it returns 'none' — another customer's order is never shown to a guest.",
    request: z.object({
      memberToken: z.string().min(1).max(200).optional(),
    }),
    response: subscriptionView,
    async handler(ctx, args) {
      if (args.memberToken) {
        const wa = await memberWhatsappForToken(ctx, args.memberToken);
        if (wa) {
          const row = await latestSubscriptionForWhatsapp(ctx, wa);
          return subscriptionRowView(row);
        }
      }
      return subscriptionRowView(undefined);
    },
  }),

  startSubscription: defineAction({
    description:
      "Creates a pending Rp35.000/1-month subscription order with the viewer's name, WhatsApp number and chosen payment method, awaiting admin approval after payment.",
    request: z.object({
      name: z.string().trim().min(2).max(80),
      whatsapp: z.string().trim().min(8).max(20),
      paymentMethod: z.string().trim().min(1).max(40).optional(),
    }),
    response: z.object({ ok: z.literal(true), id: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; id: number }> {
      const db = ctx.db<typeof schema>();
      // Re-registering with the same WhatsApp number reuses the existing
      // order instead of piling up duplicates: a pending order just gets
      // the newly chosen payment method, and an already-active member is
      // pointed at their active subscription.
      const existing = await latestSubscriptionForWhatsapp(
        ctx,
        normalizeWhatsapp(args.whatsapp),
      );
      if (existing) {
        const existingState = subscriptionRowView(existing).state;
        if (existingState === "active") {
          return { ok: true, id: existing.id };
        }
        if (existingState === "pending") {
          if (args.paymentMethod && args.paymentMethod !== existing.paymentMethod) {
            await db
              .update(schema.subscriptions)
              .set({ paymentMethod: args.paymentMethod })
              .where(eq(schema.subscriptions.id, existing.id));
            ctx.invalidateQueries();
          }
          return { ok: true, id: existing.id };
        }
      }
      const inserted = await db
        .insert(schema.subscriptions)
        .values({
          name: args.name,
          whatsapp: args.whatsapp,
          paymentMethod: args.paymentMethod ?? null,
          priceIdr: SUBSCRIPTION_PRICE_IDR,
          status: "pending",
        })
        .returning({ id: schema.subscriptions.id });
      const row = inserted[0];
      if (!row) throw new Error("startSubscription: insert returned no rows");
      ctx.invalidateQueries();
      return { ok: true, id: row.id };
    },
  }),

  confirmSubscriptionPaid: defineAction({
    description:
      "ADMIN ONLY: approves one pending subscription order (by id) after the admin verified the customer's WhatsApp payment confirmation, activating it for 30 days. Requires the admin token; customers cannot approve their own orders.",
    request: z.object({
      id: z.number().int().min(1),
      adminToken: z.string().min(1).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.subscriptions)
        .where(eq(schema.subscriptions.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) {
        throw new Error("Pesanan langganan tidak ditemukan.");
      }
      if (row.status !== "pending") {
        throw new Error("Pesanan ini sudah tidak menunggu persetujuan.");
      }
      const now = new Date();
      const expires = new Date(now.getTime() + SUBSCRIPTION_DAYS * 86400000);
      await db
        .update(schema.subscriptions)
        .set({ status: "active", startsAt: now, expiresAt: expires })
        .where(eq(schema.subscriptions.id, row.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteSubscriptionAdmin: defineAction({
    description:
      "ADMIN ONLY: permanently deletes one subscription order by id (rejecting a pending order or removing a duplicate/expired/active record; deleting an active order revokes that member's access). Requires the admin token; customers cannot delete orders.",
    request: z.object({
      id: z.number().int().min(1),
      adminToken: z.string().min(1).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.subscriptions)
        .where(eq(schema.subscriptions.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) {
        throw new Error(
          "Pesanan langganan tidak ditemukan (mungkin sudah dihapus).",
        );
      }
      await db
        .delete(schema.subscriptions)
        .where(eq(schema.subscriptions.id, row.id));
      // If that was the member's only order, end their login sessions too
      // so a deleted/rejected customer is not left "logged in" with no
      // subscription behind the session.
      const normalized = normalizeWhatsapp(row.whatsapp);
      const remaining = await db.select().from(schema.subscriptions);
      const stillHasOrder = remaining.some(
        (r) => normalizeWhatsapp(r.whatsapp) === normalized,
      );
      if (!stillHasOrder) {
        await db
          .delete(schema.memberSessions)
          .where(eq(schema.memberSessions.whatsapp, normalized));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getAdminAccess: defineAction({
    description:
      "Reports whether an admin token has been set yet, so the admin page can show the first-time setup form or the token entry form.",
    request: z.object({}),
    response: z.object({ tokenSet: z.boolean() }),
    async handler(ctx) {
      return { tokenSet: (await getAdminToken(ctx)) != null };
    },
  }),

  setupAdminToken: defineAction({
    description:
      "Sets the admin token the first time only (stored server-side, never returned). Fails once a token exists.",
    request: z.object({ adminToken: z.string().trim().min(8).max(200) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const existing = await getAdminToken(ctx);
      if (existing) {
        throw new Error("Token admin sudah diatur dan tidak bisa diganti dari halaman ini.");
      }
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.settings)
        .values({ key: "admin_token", value: args.adminToken })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value: args.adminToken },
        });
      return { ok: true };
    },
  }),

  listSubscriptionsAdmin: defineAction({
    description:
      "ADMIN ONLY: lists every subscription order for the approval page — pending orders first (newest first), then active, then expired. Requires the admin token.",
    request: z.object({ adminToken: z.string().min(1).max(200) }),
    response: z.object({
      subscriptions: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          whatsapp: z.string(),
          paymentMethod: z.string().nullable(),
          priceIdr: z.number(),
          state: z.enum(["pending", "active", "expired"]),
          createdAt: z.string(),
          startsAt: z.string().nullable(),
          expiresAt: z.string().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireAdmin(ctx, args.adminToken);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.subscriptions)
        .orderBy(desc(schema.subscriptions.id));
      const rank = { pending: 0, active: 1, expired: 2 } as const;
      const items = rows
        .map((row) => {
          const view = subscriptionRowView(row);
          return {
            id: row.id,
            name: row.name,
            whatsapp: row.whatsapp,
            paymentMethod: row.paymentMethod ?? null,
            priceIdr: row.priceIdr,
            state: (view.state === "none" ? "pending" : view.state) as
              | "pending"
              | "active"
              | "expired",
            createdAt: row.createdAt.toISOString(),
            startsAt: view.startsAt,
            expiresAt: view.expiresAt,
          };
        })
        .sort((a, b) => rank[a.state] - rank[b.state] || b.id - a.id);
      return { subscriptions: items };
    },
  }),

  loginMember: defineAction({
    description:
      "Member login with the WhatsApp number used at subscription time (name, when given, must match the subscription record). Issues a session token; the returned status is that number's own subscription state — 'none' when no subscription exists for the number.",
    request: z.object({
      whatsapp: z.string().trim().min(8).max(20),
      name: z.string().trim().max(80).optional(),
    }),
    response: z.object({
      status: z.enum(["none", "pending", "active", "expired"]),
      token: z.string().nullable(),
      name: z.string().nullable(),
      whatsapp: z.string().nullable(),
      expiresAt: z.string().nullable(),
      daysLeft: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const none = {
        status: "none" as const,
        token: null,
        name: null,
        whatsapp: null,
        expiresAt: null,
        daysLeft: null,
      };
      const normalized = normalizeWhatsapp(args.whatsapp);
      if (normalized.length < 9) return none;
      const row = await latestSubscriptionForWhatsapp(ctx, normalized);
      if (!row) return none;
      // When the member types a name, it must match the subscription
      // record — a wrong name is reported the same as an unknown number
      // so the form cannot be used to probe other customers' names.
      if (
        args.name &&
        args.name.trim().toLowerCase() !== row.name.trim().toLowerCase()
      ) {
        return none;
      }
      const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(
        /-/g,
        "",
      );
      const db = ctx.db<typeof schema>();
      await db.insert(schema.memberSessions).values({
        token,
        whatsapp: normalized,
        name: row.name,
        createdAt: Date.now(),
      });
      const view = subscriptionRowView(row);
      return {
        status: view.state === "none" ? ("pending" as const) : view.state,
        token,
        name: row.name,
        whatsapp: normalized,
        expiresAt: view.expiresAt,
        daysLeft: view.daysLeft,
      };
    },
  }),

  getMemberSession: defineAction({
    description:
      "Resolves a member session token to the member and their current subscription status (re-checked live, so an admin approval takes effect without logging in again).",
    request: z.object({ token: z.string().min(1).max(200) }),
    response: z.object({
      loggedIn: z.boolean(),
      status: z.enum(["none", "pending", "active", "expired"]),
      name: z.string().nullable(),
      whatsapp: z.string().nullable(),
      expiresAt: z.string().nullable(),
      daysLeft: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const wa = await memberWhatsappForToken(ctx, args.token);
      if (!wa) {
        return {
          loggedIn: false,
          status: "none" as const,
          name: null,
          whatsapp: null,
          expiresAt: null,
          daysLeft: null,
        };
      }
      const db = ctx.db<typeof schema>();
      const sessions = await db
        .select()
        .from(schema.memberSessions)
        .where(eq(schema.memberSessions.token, args.token))
        .limit(1);
      const row = await latestSubscriptionForWhatsapp(ctx, wa);
      const view = subscriptionRowView(row);
      return {
        loggedIn: true,
        status: view.state,
        name: sessions[0]?.name ?? view.name,
        whatsapp: wa,
        expiresAt: view.expiresAt,
        daysLeft: view.daysLeft,
      };
    },
  }),

  logoutMember: defineAction({
    description: "Ends a member session (deletes its token server-side).",
    request: z.object({ token: z.string().min(1).max(200) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.memberSessions)
        .where(eq(schema.memberSessions.token, args.token));
      return { ok: true };
    },
  }),

  toggleFavorite: defineAction({
    description: "Adds a drama to favorites, or removes it if already saved.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      title: z.string().min(1).max(300),
      cover: z.string().max(1000).nullable(),
      rating: z.number().nullable(),
      episodes: z.number().nullable(),
    }),
    response: z.object({ favorited: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.favorites)
        .where(
          and(
            eq(schema.favorites.provider, args.provider),
            eq(schema.favorites.dramaId, args.dramaId),
          ),
        )
        .limit(1);
      if (existing[0]) {
        await db
          .delete(schema.favorites)
          .where(eq(schema.favorites.id, existing[0].id));
        ctx.invalidateQueries();
        return { favorited: false };
      }
      await db.insert(schema.favorites).values({
        provider: args.provider,
        dramaId: args.dramaId,
        title: args.title,
        cover: args.cover,
        rating: args.rating,
        episodes: args.episodes,
      });
      ctx.invalidateQueries();
      return { favorited: true };
    },
  }),

  listFavorites: defineAction({
    description: "Lists saved favorite dramas, newest first.",
    request: z.object({}),
    response: z.object({
      favorites: z.array(
        z.object({
          provider: z.string(),
          dramaId: z.string(),
          title: z.string(),
          cover: z.string().nullable(),
          rating: z.number().nullable(),
          episodes: z.number().nullable(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.favorites)
        .orderBy(desc(schema.favorites.id));
      return {
        favorites: rows.map((r) => ({
          provider: r.provider,
          dramaId: r.dramaId,
          title: r.title,
          cover: r.cover,
          rating: r.rating,
          episodes: r.episodes,
        })),
      };
    },
  }),

  isFavorite: defineAction({
    description: "Checks whether one drama is in the favorites list.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
    }),
    response: z.object({ favorited: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.favorites)
        .where(
          and(
            eq(schema.favorites.provider, args.provider),
            eq(schema.favorites.dramaId, args.dramaId),
          ),
        )
        .limit(1);
      return { favorited: rows.length > 0 };
    },
  }),

  recordHistory: defineAction({
    description:
      "Records that the viewer started watching an episode, for the continue-watching row.",
    request: z.object({
      provider: z.string().min(1).max(40),
      dramaId: z.string().min(1).max(200),
      title: z.string().min(1).max(300),
      cover: z.string().max(1000).nullable(),
      episode: z.number().int().min(1).max(10000),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.history)
        .values({
          provider: args.provider,
          dramaId: args.dramaId,
          title: args.title,
          cover: args.cover,
          episode: args.episode,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.history.provider, schema.history.dramaId],
          set: {
            title: args.title,
            cover: args.cover,
            episode: args.episode,
            updatedAt: new Date(),
          },
        });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listHistory: defineAction({
    description: "Lists recently watched dramas with the last episode reached.",
    request: z.object({ limit: z.number().int().min(1).max(50).default(20) }),
    response: z.object({
      history: z.array(
        z.object({
          provider: z.string(),
          dramaId: z.string(),
          title: z.string(),
          cover: z.string().nullable(),
          episode: z.number(),
          updatedAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.history)
        .orderBy(desc(schema.history.updatedAt))
        .limit(args.limit);
      return {
        history: rows.map((r) => ({
          provider: r.provider,
          dramaId: r.dramaId,
          title: r.title,
          cover: r.cover,
          episode: r.episode,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
  }),
} satisfies ActionsModule;
