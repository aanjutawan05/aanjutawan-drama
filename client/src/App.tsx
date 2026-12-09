import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
keepPreviousData,
useMutation,
useQuery,
useQueryClient,
} from "@tanstack/react-query";
import Hls, {
type LoaderCallbacks,
type LoaderConfiguration,
type LoaderContext,
type LoaderStats,
} from "hls.js";
import {
AlertTriangle,
Bookmark,
BookmarkCheck,
CalendarClock,
Captions,
Check,
CheckCircle2,
ChevronLeft,
ChevronRight,
Clapperboard,
Clock,
Copy,
Crown,
Download,
Flame,
Gauge,
History as HistoryIcon,
Home,
KeyRound,
Layers,
LayoutGrid,
Loader2,
Lock,
LogIn,
LogOut,
MessageCircle,
Play,
PlugZap,
QrCode,
RefreshCw,
Search,
ShieldCheck,
Sparkles,
Star,
Trash2,
Volume2,
Wallet,
WifiOff,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import qrisPoster from "./assets/qris-poster.jpeg";

const FIELDS = actionFields<typeof Actions>();

type DramaItem = ApiResponse<typeof api, "searchDramas">["items"][number];
type Subscription = ApiResponse<typeof api, "getSubscription">;

// Fallback provider list, used only until the live DramaBuzz directory
// (getProviders) loads or when it cannot be reached. The real picker shows
// every platform DramaBuzz lists — see App. Totals are the same verified
// catalog totals the server reports (see PROVIDER_TOTAL_TITLES); null
// means the total cannot be determined.
const FALLBACK_PROVIDERS: {
  slug: string;
  name: string;
  status: string;
  capability: string;
  totalCount: number | null;
  totalApprox: boolean;
}[] = [
  { slug: "dramabox", name: "DramaBox", status: "active", capability: "playable", totalCount: 1732, totalApprox: false },
  { slug: "shortmax", name: "ShortMax", status: "active", capability: "playable", totalCount: 104, totalApprox: false },
  { slug: "netshort", name: "NetShort", status: "active", capability: "playable", totalCount: 3567, totalApprox: false },
  { slug: "dramawave", name: "DramaWave", status: "active", capability: "playable", totalCount: 60, totalApprox: false },
  { slug: "goodshort", name: "GoodShort", status: "active", capability: "playable", totalCount: 300, totalApprox: false },
];

// Provider picker groups, in display order: playable first so customers
// land on a provider that actually plays, then catalog-only, then the
// broken / maintenance / coming ones — still listed, clearly labelled,
// never hidden.
const PROVIDER_GROUPS: { capability: string; label: string; suffix: string }[] = [
  { capability: "playable", label: "Bisa diputar", suffix: "" },
  { capability: "catalog", label: "Hanya katalog", suffix: " · hanya katalog" },
  { capability: "broken", label: "Sedang bermasalah", suffix: " · bermasalah" },
  { capability: "maintenance", label: "Maintenance", suffix: " · maintenance" },
  { capability: "coming", label: "Segera hadir", suffix: " · segera hadir" },
];

// Display names for every provider slug, filled from the live directory by
// App so detail/watch screens can label dramas from any provider.
const providerNames = new Map<string, string>(
  FALLBACK_PROVIDERS.map((p) => [p.slug, p.name]),
);

// The genre categories of one provider, from the server's scan of that
// provider's REAL catalog (PineDrama: its native category list; others:
// the tags counted on its catalog pages). Names are the provider's own
// tag names, so every chip leads to videos that actually carry that
// genre — there is no fixed genre list that could drift out of sync
// with a provider's catalog.
function useProviderCategories(provider: string) {
  const q = useQuery({
    queryKey: ["categories", provider],
    queryFn: () => api.getCategories({ provider }),
    staleTime: 5 * 60 * 1000,
  });
  return q.data?.status === "ok" ? q.data.categories : [];
}

// Permanent category chip rail for Cari and Jelajahi: always visible under
// the page's main control/title, before and after any search, so a genre
// page is one tap away. Chips are only the categories the selected
// provider actually returns from getCategories (with its title counts
// when it reports them) — never an invented genre list. A provider that
// returns an empty list gets an honest note instead of fake chips; while
// the list is still loading, neither chips nor the note appear.
function CategoryRail({
  provider,
  onOpenGenre,
}: {
  provider: string;
  onOpenGenre: (genre: string) => void;
}) {
  const q = useQuery({
    queryKey: ["categories", provider],
    queryFn: () => api.getCategories({ provider }),
    staleTime: 5 * 60 * 1000,
  });
  const categories = q.data?.status === "ok" ? q.data.categories : [];
  const loadedEmpty = q.data?.status === "ok" && categories.length === 0;
  const loadFailed =
    q.isError || (q.data != null && q.data.status !== "ok");

  return (
    <div className="mt-4">
      <p className="text-xs font-bold uppercase tracking-widest text-[var(--dim)]">
        Kategori di {providerName(provider)}
      </p>
      {q.isPending ? (
        <p className="mt-2 text-sm text-[var(--dim)]">Memuat kategori…</p>
      ) : categories.length > 0 ? (
        <div
          className="rail-scroll -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6"
          aria-label={`Kategori di ${providerName(provider)}`}
        >
          {categories.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => onOpenGenre(c.name)}
              aria-label={
                c.count != null
                  ? `Lihat kategori ${c.name}, ${c.count} judul`
                  : `Lihat kategori ${c.name}`
              }
              className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-soft)]"
            >
              {c.name}
              {c.count != null && (
                <span className="ml-1.5 text-xs font-normal text-[var(--dim)]">
                  {c.count}
                </span>
              )}
            </button>
          ))}
        </div>
      ) : loadedEmpty ? (
        <p className="mt-2 text-sm text-[var(--dim)]">
          Provider ini belum menyediakan daftar kategori
        </p>
      ) : loadFailed ? (
        <p className="mt-2 text-sm text-[var(--dim)]">
          Daftar kategori belum bisa dimuat dari provider ini.
        </p>
      ) : null}
    </div>
  );
}

type View =
  | { name: "home" }
  | { name: "browse" }
  | { name: "search" }
  | { name: "favorites" }
  | { name: "subscribe" }
  | { name: "login" }
  | { name: "admin" }
  | { name: "genre"; genre: string }
  | {
      name: "detail";
      provider: string;
      dramaId: string;
      fallback: DramaItem | null;
    }
  | {
      name: "watch";
      provider: string;
      dramaId: string;
      title: string;
      cover: string | null;
      episode: number;
      // "full" = Film Utuh: semua bagian menyambung otomatis dari awal
      // sampai tamat tanpa pilih episode (khusus member aktif).
      mode?: "episode" | "full";
    };

function providerName(slug: string): string {
  return providerNames.get(slug) ?? slug;
}

// Total judul katalog satu provider, diformat dengan pemisah ribuan titik
// ("2.412 judul"). "~" untuk total kira-kira (FreeReels hanya memutar
// ~25 judul); bila totalnya tidak bisa ditentukan, label jujur —
// jangan pernah mengarang angka.
function formatIdNumber(n: number): string {
  return n.toLocaleString("id-ID");
}

function providerTotalSuffix(p: {
  totalCount: number | null;
  totalApprox: boolean;
}): string {
  if (p.totalCount == null) return " · total tidak dilaporkan provider";
  return ` · ${p.totalApprox ? "~" : ""}${formatIdNumber(p.totalCount)} judul`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Payment methods (Aanjutawan Store) — numbers exactly as the owner
// provided them; do not retype or reformat the digits.
// ---------------------------------------------------------------------------

const ADMIN_WHATSAPP = "6285159809665";
const SUBSCRIPTION_PRICE_LABEL = "Rp35.000";

const BANK_METHODS: { id: string; label: string; number: string; holder: string }[] = [
  { id: "bca", label: "Bank BCA", number: "0322399471", holder: "Alrahmanto" },
  { id: "jago", label: "Bank Jago", number: "100990716618", holder: "Alrahmanto" },
  { id: "seabank", label: "Seabank", number: "901185682746", holder: "Alrahmanto" },
  { id: "bni", label: "BNI", number: "2096622981", holder: "Alrahmanto" },
];

const EWALLET_METHODS: { id: string; label: string; number: string; holder: string }[] = [
  { id: "gopay-1", label: "Gopay", number: "082384898167", holder: "Alrahmanto" },
  { id: "gopay-2", label: "Gopay", number: "085159809665", holder: "Turiyah" },
  { id: "dana", label: "Dana", number: "085805421635", holder: "ALRAHMANTO" },
  { id: "ovo", label: "Ovo", number: "082384898167", holder: "Alrahmanto" },
];

// Labels offered on the subscribe form's payment-method picker; the chosen
// label is stored on the order and shown on the admin approval page.
const PAYMENT_METHOD_OPTIONS: { value: string; label: string }[] = [
  { value: "QRIS", label: "QRIS (semua e-wallet & m-banking)" },
  ...BANK_METHODS.map((m) => ({ value: m.label, label: `${m.label} — ${m.number}` })),
  { value: "Gopay", label: "Gopay — 082384898167 / 085159809665" },
  { value: "Dana", label: "Dana — 085805421635" },
  { value: "Ovo", label: "Ovo — 082384898167" },
];

function whatsappConfirmUrl(name: string, paymentMethod: string | null): string {
  const lines = [
    "Halo Admin aanjutawan drama, saya sudah membayar langganan.",
    "",
    `Nama: ${name}`,
    `Langganan: ${SUBSCRIPTION_PRICE_LABEL}/1 bulan`,
    `Metode pembayaran: ${paymentMethod ?? "-"}`,
    `Jumlah: ${SUBSCRIPTION_PRICE_LABEL}`,
    "",
    "Mohon konfirmasi pembayaran saya supaya langganan saya aktif. Terima kasih.",
  ];
  return `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function CopyNumberButton({ number, label }: { number: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      aria-label={`Salin nomor ${label} ${number}`}
      onClick={async () => {
        let ok = false;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(number);
            ok = true;
          }
        } catch {
          ok = false;
        }
        if (!ok) {
          // Fallback for browsers/iframes where the async clipboard API
          // is unavailable or denied (older Safari needs the explicit
          // selection range for the copy command to take effect).
          const ta = document.createElement("textarea");
          ta.value = number;
          ta.readOnly = true;
          ta.style.position = "fixed";
          ta.style.top = "0";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          ta.setSelectionRange(0, number.length);
          try {
            ok = document.execCommand("copy");
          } catch {
            ok = false;
          }
          document.body.removeChild(ta);
        }
        setState(ok ? "copied" : "failed");
        window.setTimeout(() => setState("idle"), 2500);
      }}
      className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-bold text-[var(--text)]"
    >
      {state === "copied" ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {state === "copied" ? "Tersalin" : state === "failed" ? "Salin manual" : "Salin"}
    </button>
  );
}

function PaymentMethodRow({
  label,
  number,
  holder,
}: {
  label: string;
  number: string;
  holder: string;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[var(--text)]">{label}</p>
        <p className="break-all text-sm tabular-nums text-[var(--text)]">{number}</p>
        <p className="text-xs text-[var(--dim)]">a/n {holder}</p>
      </div>
      <CopyNumberButton number={number} label={label} />
    </li>
  );
}

// The full "Pembayaran Bisa Melalui" block: QRIS poster + bank and
// e-wallet lists with copy buttons, shown in the subscription flow.
function PaymentMethods() {
  return (
    <section
      aria-label="Metode pembayaran"
      className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
    >
      <h2 className="flex items-center gap-2 font-bold text-[var(--text)]">
        <Wallet className="h-5 w-5 text-[var(--gold)]" /> Pembayaran Bisa Melalui
      </h2>

      <div className="mt-4">
        <p className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
          <QrCode className="h-4 w-4" /> QRIS
        </p>
        <img
          src={qrisPoster}
          alt="Poster QRIS Aanjutawan Store — scan untuk membayar langganan"
          className="mt-2 w-full rounded-[var(--radius)] border border-[var(--border)]"
          loading="lazy"
        />
        <p className="mt-2 text-center text-xs leading-relaxed text-[var(--dim)]">
          Aanjutawan Store · NMID ID102326355264 · A01
          <br />
          Satu QRIS untuk semua aplikasi pembayaran.
        </p>
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-bold text-[var(--text)]">Transfer Bank (a/n Alrahmanto)</h3>
        <ul className="divide-y divide-[var(--border)]">
          {BANK_METHODS.map((m) => (
            <PaymentMethodRow key={m.id} label={m.label} number={m.number} holder={m.holder} />
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <h3 className="text-sm font-bold text-[var(--text)]">E-Wallet</h3>
        <ul className="divide-y divide-[var(--border)]">
          {EWALLET_METHODS.map((m) => (
            <PaymentMethodRow key={m.id} label={m.label} number={m.number} holder={m.holder} />
          ))}
        </ul>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--dim)]">
        Bayar {SUBSCRIPTION_PRICE_LABEL} ke salah satu tujuan di atas, lalu konfirmasi lewat
        WhatsApp dengan tombol konfirmasi di halaman ini. Setelah admin mengonfirmasi, langganan
        aktif selama 30 hari.
      </p>
    </section>
  );
}

// Indonesian display names for the language codes the providers use
// ("id-ID", "id_ID", "en-US", …), keyed by primary subtag.
const LANG_LABELS_ID: Record<string, string> = {
  id: "Bahasa Indonesia",
  in: "Bahasa Indonesia",
  en: "Bahasa Inggris",
  ms: "Bahasa Melayu",
  zh: "Bahasa Mandarin",
  ko: "Bahasa Korea",
  ja: "Bahasa Jepang",
  th: "Bahasa Thailand",
  vi: "Bahasa Vietnam",
  es: "Bahasa Spanyol",
  pt: "Bahasa Portugis",
  fr: "Bahasa Prancis",
  de: "Bahasa Jerman",
  it: "Bahasa Italia",
  ar: "Bahasa Arab",
  hi: "Bahasa Hindi",
  tr: "Bahasa Turki",
  ru: "Bahasa Rusia",
  bn: "Bahasa Bengali",
  te: "Bahasa Telugu",
  ta: "Bahasa Tamil",
  pl: "Bahasa Polandia",
  ro: "Bahasa Rumania",
  el: "Bahasa Yunani",
  nl: "Bahasa Belanda",
  sv: "Bahasa Swedia",
  da: "Bahasa Denmark",
  nb: "Bahasa Norwegia",
  no: "Bahasa Norwegia",
  hu: "Bahasa Hungaria",
  uk: "Bahasa Ukraina",
  cs: "Bahasa Ceko",
  fil: "Bahasa Filipino",
  tl: "Bahasa Filipino",
};

function langLabel(code: string, fallback?: string): string {
  const primary = code.toLowerCase().replace("_", "-").split("-")[0] ?? "";
  return LANG_LABELS_ID[primary] ?? fallback ?? code;
}

function isIndonesianLang(code: string): boolean {
  const primary = code.toLowerCase().replace("_", "-").split("-")[0] ?? "";
  return primary === "id" || primary === "in";
}

// ---------------------------------------------------------------------------
// Server-proxied playback (hls.js loader)
// ---------------------------------------------------------------------------
//
// The browser never connects to a DramaBuzz provider host. For HLS, every
// request hls.js makes — playlists, segments, keys, audio renditions —
// goes through this loader, which asks the artifact server to fetch the
// bytes (proxyMediaSegment action, scoped to the episode's media
// session). Direct media files and native-HLS playback use files the
// server prepared on this site's own origin instead (see Player).

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function emptyLoaderStats(): LoaderStats {
  return {
    aborted: false,
    loaded: 0,
    retry: 0,
    total: 0,
    chunkCount: 0,
    bwEstimate: 0,
    loading: { start: 0, first: 0, end: 0 },
    parsing: { start: 0, end: 0 },
    buffering: { start: 0, first: 0, end: 0 },
  };
}

// Whether this browser can decode HEVC/H.265 in a <video> element /
// MSE. Some providers (iDrama) serve their best rendition as HEVC
// with an H.264 alternative; the server uses this hint to serve a
// rendition the browser can actually play instead of one that
// stalls the player on browsers without HEVC decode.
function browserSupportsHevc(): boolean {
  try {
    if (
      typeof MediaSource !== "undefined" &&
      MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L93.B0"')
    ) {
      return true;
    }
    const v = document.createElement("video");
    return v.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"') !== "";
  } catch {
    return false;
  }
}

function makeProxyLoader(session: string) {
  return class ProxyLoader {
    context: LoaderContext | null = null;
    stats: LoaderStats = emptyLoaderStats();
    private aborted = false;

    destroy(): void {
      this.aborted = true;
    }

    abort(): void {
      this.aborted = true;
    }

    load(
      context: LoaderContext,
      _config: LoaderConfiguration,
      callbacks: LoaderCallbacks<LoaderContext>,
    ): void {
      this.context = context;
      const stats = this.stats;
      stats.loading.start = performance.now();
      api
        .proxyMediaSegment({ session, url: context.url })
        .then((res) => {
          if (this.aborted) return;
          if (res.status !== "ok" || res.dataBase64 == null) {
            callbacks.onError(
              { code: 0, text: res.message ?? "Proxy media gagal." },
              context,
              null,
              stats,
            );
            return;
          }
          let bytes = base64ToBytes(res.dataBase64);
          // Playlists that use EXT-X-BYTERANGE ask for a slice of one
          // file; the proxy returns the whole file, so cut the slice
          // here to match what a Range response would have delivered.
          if (context.rangeStart !== undefined || context.rangeEnd !== undefined) {
            bytes = bytes.subarray(
              context.rangeStart ?? 0,
              context.rangeEnd ?? bytes.length,
            );
          }
          const end = performance.now();
          stats.loading.first = end;
          stats.loading.end = end;
          stats.loaded = bytes.byteLength;
          stats.total = bytes.byteLength;
          stats.chunkCount = 1;
          const data =
            context.responseType === "arraybuffer"
              ? (bytes.buffer as ArrayBuffer)
              : new TextDecoder().decode(bytes);
          callbacks.onSuccess(
            { url: context.url, data, code: 200 },
            stats,
            context,
            null,
          );
        })
        .catch(() => {
          if (this.aborted) return;
          callbacks.onError(
            { code: 0, text: "Proxy media tidak terjangkau." },
            context,
            null,
            stats,
          );
        });
    }
  };
}

// ---------------------------------------------------------------------------
// Episode download
// ---------------------------------------------------------------------------
//
// Downloads are prepared entirely on the server: a direct MP4 is copied
// into this site's own storage (prepareMediaFile), an HLS episode is
// assembled there into one file (prepareHlsDownload). The button then
// becomes a plain download link to that file — no in-browser fetch/blob
// assembly, which is what kept failing on phones.

type DownloadInfo = {
  downloadUrl: string | null;
  downloadKind: "mp4" | "hls" | null;
  streamUrl: string | null;
  mediaSession: string | null;
};

function episodeFilename(title: string, label: string, ext: string): string {
  const clean = title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return `${clean || "Drama"} - ${label}.${ext}`;
}

// Starts the browser's own download manager for a file that already lives
// on this site's server.
function triggerDownload(fileUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = fileUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

type EpisodeDownloadState = {
  episode: number;
  phase: "preparing" | "ready" | "error";
  fileUrl: string | null;
  filename: string;
  error: string | null;
};

// State + runner for one episode download at a time (used by the watch
// screen for the playing episode and by the detail screen per episode).
function useEpisodeDownload() {
  const [state, setState] = useState<EpisodeDownloadState | null>(null);

  const start = async (
    info: DownloadInfo,
    title: string,
    episode: number,
    // Honest label override for providers whose playable video is not
    // a confirmed episode (RapidTV's single title video): the saved
    // file is then named "… - Video judul.mp4", not "… - Episode 1".
    label?: string,
  ): Promise<void> => {
    if (state && state.phase === "preparing") return; // one at a time
    if (!info.mediaSession) {
      setState({
        episode,
        phase: "error",
        fileUrl: null,
        filename: "",
        error:
          "Sesi unduhan tidak tersedia. Buka ulang episode ini lalu coba lagi.",
      });
      return;
    }
    const session = info.mediaSession;
    setState({
      episode,
      phase: "preparing",
      fileUrl: null,
      filename: "",
      error: null,
    });
    try {
      // Server menyiapkan file sebagai pekerjaan latar: jawaban
      // pertama biasanya "preparing" — polling sampai "ok" (pekerjaan
      // di server dihitung per file, jadi polling tidak mengulang dari
      // nol).
      const callPrepare = () =>
        info.downloadKind === "mp4"
          ? api.prepareMediaFile({ session })
          : api.prepareHlsDownload({ session });
      let res = await callPrepare();
      const deadline = Date.now() + 300000;
      while (res.status === "preparing" && Date.now() < deadline) {
        await new Promise((r) => window.setTimeout(r, 3000));
        res = await callPrepare();
      }
      if (res.status !== "ok" || !res.fileUrl) {
        throw new Error(
          res.status === "preparing"
            ? "Server terlalu lama menyiapkan unduhan. Coba lagi sebentar — penyiapan berlanjut di server."
            : (res.message ?? "Unduhan belum bisa disiapkan di server."),
        );
      }
      const filename = episodeFilename(
        title,
        label ?? `Episode ${episode}`,
        info.downloadKind === "mp4" ? "mp4" : "ts",
      );
      setState({
        episode,
        phase: "ready",
        fileUrl: res.fileUrl,
        filename,
        error: null,
      });
      triggerDownload(res.fileUrl, filename);
    } catch (e) {
      setState({
        episode,
        phase: "error",
        fileUrl: null,
        filename: "",
        error:
          e instanceof Error
            ? e.message
            : "Download gagal disiapkan di server. Coba lagi sebentar.",
      });
    }
  };

  return { state, start };
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function CoverImg({
  src,
  title,
  className,
}: {
  src: string | null;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--surface-2)] text-[var(--dim)] ${className ?? ""}`}
        aria-label={title}
        role="img"
      >
        <Clapperboard className="h-8 w-8" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={title}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className ?? ""}`}
    />
  );
}

function RatingBadge({ rating }: { rating: number | null }) {
  if (rating == null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--gold)]">
      <Star className="h-3.5 w-3.5 fill-current" />
      {rating.toFixed(1)}
    </span>
  );
}

function PosterCard({
  item,
  onOpen,
  width = "w-32 sm:w-36",
  badge,
  actionLabel,
}: {
  item: DramaItem;
  onOpen: (item: DramaItem) => void;
  width?: string;
  // Small label pinned to the poster's bottom-left (KHUSUS MEMBER, BARU).
  badge?: string;
  actionLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={`poster-card group ${width} shrink-0 text-left`}
      aria-label={actionLabel ?? `Lihat detail ${item.title}`}
    >
      <span className="poster-frame relative block overflow-hidden rounded-xl border border-white/5 bg-[var(--surface)]">
        <CoverImg
          src={item.cover}
          title={item.title}
          className="aspect-[2/3] w-full"
        />
        {item.rating != null && (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-[var(--gold)] backdrop-blur-sm">
            <Star className="h-3 w-3 fill-current" />
            {item.rating.toFixed(1)}
          </span>
        )}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="btn-primary flex h-11 w-11 items-center justify-center rounded-full text-white">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </span>
        {badge && (
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-[var(--gold)] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-black">
            {badge}
          </span>
        )}
      </span>
      <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-[var(--text)]">
        {item.title}
      </p>
      <p className="mt-0.5 flex items-center gap-2 text-xs text-[var(--dim)]">
        {item.episodes != null && <span>{item.episodes} eps</span>}
        {item.genre && <span className="line-clamp-1">{item.genre}</span>}
      </p>
    </button>
  );
}

function PosterGrid({
  items,
  onOpen,
}: {
  items: DramaItem[];
  onOpen: (item: DramaItem) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
      {items.map((item) => (
        <PosterCard
          key={`${item.provider}-${item.id}`}
          item={item}
          onOpen={onOpen}
          width="w-full"
        />
      ))}
    </div>
  );
}

// Top 10 ranking card: oversized outlined rank number behind the poster,
// Netflix-style, so the daily order reads at a glance.
function RankedCard({
  item,
  rank,
  onOpen,
}: {
  item: DramaItem;
  rank: number;
  onOpen: (item: DramaItem) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="poster-card group flex shrink-0 items-end text-left"
      aria-label={`Peringkat ${rank}: lihat detail ${item.title}`}
    >
      <span
        aria-hidden
        className="relative z-0 -mr-3 select-none text-[5.5rem] font-extrabold leading-[0.8] text-transparent sm:text-[6.5rem]"
        style={{ WebkitTextStroke: "3px var(--accent-soft)" }}
      >
        {rank}
      </span>
      <span className="relative z-10 w-28 sm:w-32">
        <span className="poster-frame relative block overflow-hidden rounded-xl border border-white/5 bg-[var(--surface)]">
          <CoverImg
            src={item.cover}
            title={item.title}
            className="aspect-[2/3] w-full"
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <span className="btn-primary flex h-11 w-11 items-center justify-center rounded-full text-white">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
          </span>
        </span>
        <span className="mt-2 line-clamp-2 block text-sm font-semibold leading-snug text-[var(--text)]">
          {item.title}
        </span>
        {item.episodes != null && (
          <span className="mt-0.5 block text-xs text-[var(--dim)]">
            {item.episodes} eps
          </span>
        )}
      </span>
    </button>
  );
}

// One home menu rail: heading (+ optional subtitle/icon) and a swipeable
// poster row. Used by the five home menus added 2026-12-08.
function HomeRail({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-9">
      <div className="px-4 sm:px-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text)] sm:text-xl">
          {icon}
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-sm text-[var(--dim)]">{subtitle}</p>
        )}
      </div>
      <div className="rail-scroll mt-3.5 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
        {children}
      </div>
    </section>
  );
}

type AlternateProvider = NonNullable<
  ApiResponse<typeof api, "getEpisodes">["alternateProvider"]
>;

// "Tonton lengkap di provider lain" — shown when this provider only has
// part of the drama (RapidTV: Episode 1 only; iDrama: the rest locked
// at the provider) and the same title is complete elsewhere.
function AlternateButton({
  alternate,
  onOpen,
}: {
  alternate: AlternateProvider;
  onOpen: (alternate: AlternateProvider) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(alternate)}
      aria-label={`Tonton lengkap di ${alternate.name}${alternate.episodes != null ? `, ${alternate.episodes} episode` : ""}`}
      className="btn-primary mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)] sm:w-auto"
    >
      <Play className="h-5 w-5 fill-current" />
      Tonton Lengkap di {alternate.name}
      {alternate.episodes != null && (
        <span className="text-sm font-semibold opacity-90">
          · {alternate.episodes} episode
        </span>
      )}
    </button>
  );
}

// Customer-facing catalog failure notice. API settings live only on the
// admin page (#admin), so this never offers a connect/settings action —
// just an honest message and a retry.
function CatalogNotice({
  status,
  message,
  onRetry,
}: {
  status: "not_connected" | "api_error";
  message: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      {status === "not_connected" ? (
        <PlugZap className="mx-auto h-10 w-10 text-[var(--accent)]" />
      ) : (
        <WifiOff className="mx-auto h-10 w-10 text-[var(--accent)]" />
      )}
      <h2 className="mt-4 text-xl font-bold text-[var(--text)]">
        {status === "not_connected"
          ? "Katalog belum tersedia"
          : "DramaBuzz tidak merespons"}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
        {message ??
          (status === "not_connected"
            ? "Katalog drama belum tersedia saat ini. Coba lagi sebentar lagi."
            : "Provider sedang lambat atau tidak merespons. Coba muat ulang sebentar lagi.")}
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center justify-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </button>
      </div>
    </div>
  );
}

function formatCacheTime(ms: number): string {
  return new Date(ms).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Shown when a view renders the server's last stored copy because the
// provider is slow/unreachable: the data is real but not fresh, and Muat
// Ulang makes a genuine new live attempt (forceRefresh).
function StaleBanner({
  cachedAt,
  onRefresh,
  refreshing,
}: {
  cachedAt: number | null;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius)] border border-[var(--gold)]/50 bg-[var(--surface)] px-3.5 py-2.5">
      <Clock className="h-4 w-4 shrink-0 text-[var(--gold)]" aria-hidden />
      <p className="flex-1 text-xs leading-relaxed text-[var(--dim)]">
        Menampilkan <span className="font-bold text-[var(--text)]">data terakhir</span>
        {cachedAt != null ? ` · ${formatCacheTime(cachedAt)}` : ""}. Provider
        sedang lambat, jadi salinan terakhir ditampilkan dulu.
      </p>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-bold text-[var(--text)] disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
        Muat Ulang
      </button>
    </div>
  );
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 px-4 py-16 text-[var(--dim)]">
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

// Featured hero, after the owner's reference design: a wide rounded
// banner with the cover bleeding to the right, title/meta/actions on a
// dark gradient at the left. The banner is a real swipeable carousel:
// drag / swipe left-right (touch or mouse), arrow buttons, dot
// indicators, and keyboard arrows all move between the top titles.
function HeroCarousel({
  items,
  label,
  onOpen,
  onWatch,
}: {
  items: DramaItem[];
  label: string;
  onOpen: (item: DramaItem) => void;
  onWatch: (provider: string, dramaId: string, title: string, cover: string | null, episode: number) => void;
}) {
  const slides = items.slice(0, 5);
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const dragRef = useRef<{ startX: number; startY: number; active: boolean; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const clamped = Math.min(index, Math.max(slides.length - 1, 0));
  if (slides.length === 0) return null;

  const go = (i: number) =>
    setIndex(((i % slides.length) + slides.length) % slides.length);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (slides.length < 2) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, active: true, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d?.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    // Gerakan yang lebih vertikal = penonton sedang scroll halaman,
    // bukan menggeser hero — lepaskan drag-nya.
    if (!d.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
      d.active = false;
      setDragX(0);
      return;
    }
    if (Math.abs(dx) > 6) d.moved = true;
    if (d.moved) setDragX(dx);
  };
  const endDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d?.active) {
      setDragX(0);
      return;
    }
    if (d.moved && Math.abs(dragX) > 48) {
      go(clamped + (dragX < 0 ? 1 : -1));
      // Klik yang menyusul geseran tidak boleh membuka tombol di bawahnya.
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 250);
    }
    setDragX(0);
  };

  return (
    <section className="px-4 pt-4 sm:px-6" aria-label="Drama pilihan teratas">
      <div
        className="relative overflow-hidden rounded-3xl border border-white/5 bg-[var(--surface)]"
        style={{ touchAction: "pan-y" }}
        role="region"
        aria-roledescription="carousel"
        aria-label="Drama pilihan teratas — geser untuk melihat pilihan lain"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(clamped + 1);
          if (e.key === "ArrowLeft") go(clamped - 1);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <div
          className={`flex ${dragX === 0 ? "transition-transform duration-500 ease-out" : ""}`}
          style={{ transform: `translateX(calc(${-clamped * 100}% + ${dragX}px))` }}
        >
          {slides.map((item, i) => (
            <div
              key={`${item.provider}-${item.id}`}
              className="relative min-w-full shrink-0 select-none"
              aria-hidden={i !== clamped}
            >
              <CoverImg
                src={item.cover}
                title={item.title}
                className="pointer-events-none h-[400px] w-full object-[center_22%] sm:h-[430px] lg:h-[460px]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070714]/95 via-[#070714]/55 to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070714]/85 via-transparent to-transparent" />
              <div className="absolute inset-0 flex flex-col justify-end p-5 pb-14 sm:p-8 sm:pb-14 lg:max-w-2xl lg:justify-center lg:pb-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent-soft)]">
                  {label} · {providerName(item.provider)}
                </p>
                {i === clamped ? (
                  <h1 className="mt-2 line-clamp-3 max-w-xl text-3xl font-extrabold leading-[1.12] text-white sm:text-4xl lg:text-[2.75rem]">
                    {item.title}
                  </h1>
                ) : (
                  <p className="mt-2 line-clamp-3 max-w-xl text-3xl font-extrabold leading-[1.12] text-white sm:text-4xl lg:text-[2.75rem]">
                    {item.title}
                  </p>
                )}
                <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/85">
                  <RatingBadge rating={item.rating} />
                  {item.episodes != null && <span>{item.episodes} episode</span>}
                  {item.genre && <span className="line-clamp-1 max-w-[16rem]">{item.genre}</span>}
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    tabIndex={i === clamped ? 0 : -1}
                    onClick={() => onWatch(item.provider, item.id, item.title, item.cover, 1)}
                    className="btn-primary inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)] sm:px-6"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    Tonton Sekarang
                  </button>
                  <button
                    type="button"
                    tabIndex={i === clamped ? 0 : -1}
                    onClick={() => onOpen(item)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-white/20 bg-white/10 px-4 font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:px-5"
                  >
                    Info Detail
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(clamped - 1)}
              aria-label="Pilihan sebelumnya"
              className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(clamped + 1)}
              aria-label="Pilihan berikutnya"
              className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
            <div className="absolute bottom-3 right-4 flex items-center sm:bottom-5 sm:right-6">
              {slides.map((s, i) => (
                <button
                  key={`${s.provider}-${s.id}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Tampilkan pilihan ${i + 1}: ${s.title}`}
                  aria-current={i === clamped ? "true" : undefined}
                  className="flex h-8 items-center px-1"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-300 ${
                      i === clamped ? "w-7 bg-[var(--accent)]" : "w-2 bg-white/40"
                    }`}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

function HomeView({
  provider,
  subscribed,
  onOpen,
  onWatch,
  onOpenGenre,
  onSubscribe,
  onBrowse,
}: {
  provider: string;
  subscribed: boolean;
  onOpen: (item: DramaItem) => void;
  onWatch: (provider: string, dramaId: string, title: string, cover: string | null, episode: number, mode?: "episode" | "full") => void;
  onOpenGenre: (genre: string) => void;
  onSubscribe: () => void;
  onBrowse: () => void;
}) {
  // Progressive home: the highlights query is ONE fast provider call, so
  // posters paint as soon as it lands; the full multi-section feed swaps in
  // when it arrives. `bust` makes Coba Lagi / Muat Ulang re-run both queries
  // with forceRefresh, i.e. a genuine new live attempt on the server.
  const [bust, setBust] = useState(0);
  const retry = () => setBust((b) => b + 1);
  const feed = useQuery({
    queryKey: ["home", provider, bust],
    queryFn: () =>
      api.getHomeFeed({ provider, page: 1, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });
  const highlights = useQuery({
    queryKey: ["highlights", provider, bust],
    queryFn: () =>
      api.getHomeHighlights({ provider, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });
  const history = useQuery({
    queryKey: ["history"],
    queryFn: () => api.listHistory({ limit: 12 }),
  });
  const categories = useProviderCategories(provider);
  const themed = useQuery({
    queryKey: ["themed", provider, bust],
    queryFn: () =>
      api.getThemedCollections({ provider, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });
  const recommendations = useQuery({
    queryKey: ["recommendations", provider, bust],
    queryFn: () =>
      api.getRecommendations({ provider, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });

  const feedOk = feed.data?.status === "ok" ? feed.data : null;
  const hlOk =
    highlights.data?.status === "ok" && highlights.data.items.length > 0
      ? highlights.data
      : null;

  if (!feedOk && hlOk) {
    // First paint from the fast list while the full feed is on its way (or
    // failed): hero + one rail now, never a blank spinner or empty error.
    return (
      <div className="pb-6">
        {hlOk.stale && (
          <div className="px-4 pt-4 sm:px-6">
            <StaleBanner
              cachedAt={hlOk.cachedAt}
              onRefresh={retry}
              refreshing={feed.isFetching || highlights.isFetching}
            />
          </div>
        )}
        <HeroCarousel
          items={hlOk.items}
          label="Pilihan Teratas"
          onOpen={onOpen}
          onWatch={onWatch}
        />
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3 px-4 sm:px-6">
            <h2 className="text-lg font-bold text-[var(--text)] sm:text-xl">
              Sedang Trending
              <span className="ml-2 text-sm font-semibold text-[var(--dim)]">
                {hlOk.items.length} judul
              </span>
            </h2>
            <button
              type="button"
              onClick={onBrowse}
              className="shrink-0 text-sm font-semibold text-[var(--accent-soft)] hover:text-[var(--accent)]"
            >
              Lihat Semua
            </button>
          </div>
          <div className="rail-scroll mt-3.5 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
            {hlOk.items.slice(1).map((item) => (
              <PosterCard key={`${item.provider}-${item.id}`} item={item} onOpen={onOpen} />
            ))}
          </div>
        </section>
        {feed.isPending || feed.isFetching ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-[var(--dim)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Memuat bagian beranda lainnya…</span>
          </div>
        ) : (
          <div className="mx-4 mt-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
            <p className="text-sm text-[var(--dim)]">
              {feed.data?.message ??
                "Bagian beranda lainnya belum bisa dimuat dari provider."}
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-3 inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!feedOk) {
    if (feed.isPending || highlights.isPending) {
      return <LoadingRow label="Memuat drama dari DramaBuzz…" />;
    }
    const status: "not_connected" | "api_error" =
      feed.data?.status === "not_connected" ||
      highlights.data?.status === "not_connected"
        ? "not_connected"
        : "api_error";
    const message =
      feed.data?.message ??
      highlights.data?.message ??
      "Gagal memuat beranda. Coba lagi sebentar.";
    return (
      <CatalogNotice
        status={status}
        message={message}
        onRetry={retry}
      />
    );
  }

  const sections = feedOk.sections;
  const hero = sections[0]?.items[0];
  const historyItems = history.data?.history ?? [];
  const totalShown = sections.reduce((n, s) => n + s.items.length, 0);
  const dedupeHome = (items: DramaItem[]): DramaItem[] => {
    const seen = new Set<string>();
    return items.filter((item) => {
      const key = `${item.provider}-${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const allHomeItems = dedupeHome(sections.flatMap((s) => s.items));
  // Top 10: the provider's own trending/popular order (highlights list),
  // topped up from the feed sections when that list is short.
  const top10 = dedupeHome([...(hlOk?.items ?? []), ...allHomeItems]).slice(0, 10);
  const baruSection =
    sections.find((s) => /baru|terbaru|new|rilis|latest/i.test(s.title)) ??
    sections[1] ??
    sections[0];
  const baruItems = (baruSection?.items ?? []).slice(0, 15);
  // RapidTV (Episode 1 only) and iDrama (rest locked at the provider)
  // cannot play a drama start-to-finish, so no Film Utuh rail there.
  const partialProvider = provider === "rapidtv" || provider === "idrama";
  const filmUtuhPool = allHomeItems.filter(
    (item) => item.episodes == null || item.episodes >= 10,
  );
  const filmUtuhItems = (
    filmUtuhPool.length > 12 ? filmUtuhPool.slice(5, 17) : filmUtuhPool
  ).slice(0, 12);
  const themedCollections =
    themed.data?.status === "ok" ? themed.data.collections : [];
  const reco =
    recommendations.data?.status === "ok" ? recommendations.data : null;

  return (
    <div className="pb-6">
      {feedOk.stale && (
        <div className="px-4 pt-4 sm:px-6">
          <StaleBanner
            cachedAt={feedOk.cachedAt}
            onRefresh={retry}
            refreshing={feed.isFetching}
          />
        </div>
      )}
      {hero && (
        <HeroCarousel
          items={sections[0]?.items ?? []}
          label={sections[0]?.title ?? "Pilihan Teratas"}
          onOpen={onOpen}
          onWatch={onWatch}
        />
      )}

      {!subscribed && (
        <button
          type="button"
          onClick={onSubscribe}
          className="mx-4 mt-5 flex w-[calc(100%-2rem)] items-center gap-3.5 rounded-2xl border border-[var(--accent)]/35 bg-gradient-to-r from-[#1d1245] via-[var(--surface)] to-[var(--surface)] p-4 text-left sm:mx-6 sm:w-[calc(100%-3rem)]"
        >
          <span className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"><Crown className="h-6 w-6" /></span>
          <span>
            <span className="block font-bold text-[var(--text)]">
              Langganan Rp35.000/bulan
            </span>
            <span className="block text-sm text-[var(--dim)]">
              Nonton semua drama &amp; semua episode tanpa batas. 2 episode pertama gratis.
            </span>
          </span>
        </button>
      )}

      {categories.length > 0 && (
        <div className="rail-scroll mt-6 flex gap-2 overflow-x-auto px-4 sm:px-6" role="list" aria-label={`Kategori di ${providerName(provider)}`}>
          {categories.map((c) => (
            <button
              key={c.name}
              type="button"
              role="listitem"
              onClick={() => onOpenGenre(c.name)}
              className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-soft)]"
            >
              {c.name}
              {c.count != null && (
                <span className="ml-1.5 text-xs font-normal text-[var(--dim)]">{c.count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {historyItems.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 px-4 text-lg font-bold text-[var(--text)] sm:px-6 sm:text-xl">
            <HistoryIcon className="h-5 w-5 text-[var(--accent-soft)]" />
            Lanjutkan Menonton
          </h2>
          <div className="rail-scroll mt-3.5 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
            {historyItems.map((h) => (
              <button
                key={`${h.provider}-${h.dramaId}`}
                type="button"
                onClick={() => onWatch(h.provider, h.dramaId, h.title, h.cover, h.episode)}
                className="poster-card group w-60 shrink-0 text-left sm:w-72"
                aria-label={`Lanjutkan ${h.title} episode ${h.episode}`}
              >
                <span className="poster-frame relative block overflow-hidden rounded-xl border border-white/5 bg-[var(--surface)]">
                  <CoverImg
                    src={h.cover}
                    title={h.title}
                    className="aspect-video w-full object-[center_25%]"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <span className="btn-primary flex h-11 w-11 items-center justify-center rounded-full text-white">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </span>
                  <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                    Eps {h.episode}
                  </span>
                </span>
                <p className="mt-2 line-clamp-1 text-sm font-semibold text-[var(--text)]">
                  {h.title}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[var(--accent-soft)]">
                  Episode {h.episode} · {providerName(h.provider)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}


      {top10.length > 0 && (
        <HomeRail
          title="Top 10 Paling Ditonton"
          subtitle={`Peringkat teratas di ${providerName(provider)} hari ini`}
          icon={<Flame className="h-5 w-5 text-[var(--gold)]" />}
        >
          {top10.map((item, i) => (
            <RankedCard
              key={`${item.provider}-${item.id}`}
              item={item}
              rank={i + 1}
              onOpen={onOpen}
            />
          ))}
        </HomeRail>
      )}

      <section className="mt-9">
        <div className="px-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text)] sm:text-xl">
            <Layers className="h-5 w-5 text-[var(--accent-soft)]" />
            Koleksi Bertema
          </h2>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            Cerita yang paling dicari: CEO dingin, balas dendam, reinkarnasi,
            dan pernikahan kontrak.
          </p>
        </div>
        {themed.isPending && (
          <div className="flex items-center gap-2 px-4 py-6 text-[var(--dim)] sm:px-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Memuat koleksi bertema…</span>
          </div>
        )}
        {themed.data?.status !== "ok" && !themed.isPending && (
          <p className="px-4 pt-3 text-sm text-[var(--dim)] sm:px-6">
            {themed.data?.message ??
              "Koleksi bertema belum bisa dimuat dari provider ini."}
          </p>
        )}
        {themedCollections
          .filter((c) => c.items.length > 0)
          .map((collection) => (
            <div key={collection.key} className="mt-5">
              <h3 className="px-4 text-base font-bold text-[var(--text)] sm:px-6">
                {collection.title}
                <span className="ml-2 text-sm font-semibold text-[var(--dim)]">
                  {collection.items.length} judul
                </span>
              </h3>
              <div className="rail-scroll mt-3 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
                {collection.items.map((item) => (
                  <PosterCard
                    key={`${item.provider}-${item.id}`}
                    item={item}
                    onOpen={onOpen}
                    width="w-28 sm:w-32"
                  />
                ))}
              </div>
            </div>
          ))}
      </section>

      {!partialProvider && filmUtuhItems.length > 0 && (
        <HomeRail
          title="Film Utuh — Tanpa Episode"
          subtitle="Nonton dari awal sampai tamat dalam satu putaran, tanpa pilih episode."
          icon={<Clapperboard className="h-5 w-5 text-[var(--gold)]" />}
        >
          {filmUtuhItems.map((item) => (
            <PosterCard
              key={`${item.provider}-${item.id}`}
              item={item}
              badge="KHUSUS MEMBER"
              actionLabel={
                subscribed
                  ? `Tonton Film Utuh ${item.title} dari awal sampai tamat`
                  : `Film Utuh ${item.title} khusus member, buka halaman langganan`
              }
              onOpen={() =>
                subscribed
                  ? onWatch(item.provider, item.id, item.title, item.cover, 1, "full")
                  : onSubscribe()
              }
            />
          ))}
        </HomeRail>
      )}

      {baruItems.length > 0 && (
        <HomeRail
          title="Baru Rilis / Update Hari Ini"
          subtitle={`Judul dan episode terbaru dari ${providerName(provider)}`}
          icon={<CalendarClock className="h-5 w-5 text-[var(--accent-soft)]" />}
        >
          {baruItems.map((item) => (
            <PosterCard
              key={`${item.provider}-${item.id}`}
              item={item}
              badge="BARU"
              onOpen={onOpen}
            />
          ))}
        </HomeRail>
      )}

      <section className="mt-9">
        <div className="px-4 sm:px-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--text)] sm:text-xl">
            <Sparkles className="h-5 w-5 text-[var(--gold)]" />
            Rekomendasi Untukmu
          </h2>
          {reco && reco.basedOn.length > 0 && (
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              Berdasarkan yang pernah kamu tonton dan favoritkan:{" "}
              {reco.basedOn.join(", ")}
            </p>
          )}
        </div>
        {recommendations.isPending && (
          <div className="flex items-center gap-2 px-4 py-6 text-[var(--dim)] sm:px-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Menyiapkan rekomendasi untukmu…</span>
          </div>
        )}
        {reco && reco.basedOn.length === 0 && (
          <div className="mx-4 mt-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:mx-6">
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              Belum ada rekomendasi — tonton atau favoritkan drama dulu, nanti
              saran drama yang mirip seleramu muncul di sini.
            </p>
            <button
              type="button"
              onClick={onBrowse}
              className="mt-3 inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
            >
              <LayoutGrid className="h-4 w-4" />
              Jelajahi Drama
            </button>
          </div>
        )}
        {reco && reco.basedOn.length > 0 && reco.items.length === 0 && (
          <p className="px-4 pt-3 text-sm text-[var(--dim)] sm:px-6">
            Belum ketemu drama mirip di {providerName(provider)} — coba
            provider lain di bagian atas.
          </p>
        )}
        {reco && reco.items.length > 0 && (
          <div className="rail-scroll mt-3.5 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
            {reco.items.map((item) => (
              <PosterCard
                key={`${item.provider}-${item.id}`}
                item={item}
                onOpen={onOpen}
              />
            ))}
          </div>
        )}
      </section>

      {sections.length > 0 && (
        <div className="mt-8 flex items-center justify-between gap-3 px-4 sm:px-6">
          <p className="text-sm text-[var(--dim)]">
            Menampilkan {totalShown} judul dari {providerName(provider)} di beranda
          </p>
          <button
            type="button"
            onClick={onBrowse}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 btn-primary rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            <LayoutGrid className="h-4 w-4" />
            Lihat Semua Film
          </button>
        </div>
      )}

      {sections.map((section, sIdx) => (
        <section key={section.title} className="mt-8">
          <div className="flex items-baseline justify-between gap-3 px-4 sm:px-6">
            <h2 className="text-lg font-bold text-[var(--text)] sm:text-xl">
              {section.title}
              <span className="ml-2 text-sm font-semibold text-[var(--dim)]">
                {section.items.length} judul
              </span>
            </h2>
            <button
              type="button"
              onClick={onBrowse}
              className="shrink-0 text-sm font-semibold text-[var(--accent-soft)] hover:text-[var(--accent)]"
              aria-label={`Lihat semua film ${section.title}`}
            >
              Lihat Semua
            </button>
          </div>
          <div className="rail-scroll mt-3.5 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:px-6">
            {section.items.slice(sIdx === 0 ? 1 : 0).map((item) => (
              <PosterCard key={`${item.provider}-${item.id}`} item={item} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}

      {sections.length === 0 && (
        <p className="px-4 py-14 text-center text-sm text-[var(--dim)]">
          Feed {providerName(provider)} sedang kosong dari DramaBuzz. Coba provider lain di bagian atas.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Jelajahi — full per-provider catalog with load-more pagination
// ---------------------------------------------------------------------------

function BrowseView({
  provider,
  knownTotal,
  knownTotalApprox,
  onOpen,
  onOpenGenre,
}: {
  provider: string;
  // Verified catalog total from the provider directory (getProviders).
  // Used when this provider's browse pages never report a totalCount
  // themselves — e.g. DramaBox — so Jelajahi still shows the real total.
  knownTotal: number | null;
  knownTotalApprox: boolean;
  onOpen: (item: DramaItem) => void;
  onOpenGenre: (genre: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DramaItem[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const itemsRef = useRef<DramaItem[]>([]);
  const appliedPage = useRef(0);
  // Consecutive pages that added no new title. Several providers serve
  // their catalog as a windowed feed with "stall blocks" — a few pages
  // in a row can repeat already-shown titles in the middle of the list
  // (verified live: ReelShort stalls 3 pages, DramaBox 2) — so one dry
  // page is NOT the end of the catalog. The walk only stops early after
  // many dry pages in a row, which is what a feed that merely cycles
  // its whole catalog forever looks like.
  const dryPages = useRef(0);

  const [bust, setBust] = useState(0);
  const retry = () => setBust((b) => b + 1);
  const browse = useQuery({
    queryKey: ["browse", provider, page, bust],
    queryFn: () =>
      api.browseCatalog({ provider, page, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const data = browse.data;
    // keepPreviousData serves the PREVIOUS page's payload while the new
    // page loads; applying it would mark this page as applied (with the
    // old items) and the real payload would then be ignored — the grid
    // would never grow past page 1. Only apply a page's own payload.
    if (!data || browse.isPlaceholderData || appliedPage.current === page)
      return;
    if (data.status !== "ok") {
      // A failed later page keeps the titles already on screen; only the
      // load-more area reports it, with a retry.
      if (page > 1) {
        setPageError(data.message ?? "Gagal memuat halaman berikutnya.");
      }
      return;
    }
    appliedPage.current = page;
    const base = page === 1 ? [] : itemsRef.current;
    const seen = new Set(base.map((i) => `${i.provider}-${i.id}`));
    const fresh = data.items.filter(
      (i) => !seen.has(`${i.provider}-${i.id}`),
    );
    const next = [...base, ...fresh];
    itemsRef.current = next;
    setItems(next);
    dryPages.current = fresh.length > 0 ? 0 : dryPages.current + 1;
    // Trust the provider's own end signal (hasMore from the server);
    // stop early only after 6 consecutive pages with no new title —
    // beyond every verified mid-catalog stall block, and the point at
    // which a still-claiming feed is only repeating itself.
    setHasMore(data.hasMore && dryPages.current < 6);
    if (data.totalCount != null) setTotalCount(data.totalCount);
    setPageError(null);
  }, [browse.data, browse.isPlaceholderData, page]);

  // The total shown in Jelajahi: the page's own totalCount when the
  // provider reports one, else the verified directory total (approx flag
  // only applies to the directory fallback — a live totalCount is exact).
  const shownTotal = totalCount ?? knownTotal;
  const shownTotalApprox = totalCount == null && knownTotalApprox;

  return (
    <div className="px-4 pb-6 pt-4 sm:px-6">
      <h1 className="text-2xl font-extrabold text-[var(--text)] sm:text-3xl">
        Semua Film · {providerName(provider)}
      </h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {items.length > 0
          ? shownTotal != null
            ? `Menampilkan ${items.length} judul dari total ${shownTotalApprox ? "~" : ""}${formatIdNumber(shownTotal)} judul di katalog ${providerName(provider)}`
            : `Menampilkan ${items.length} judul dari katalog ${providerName(provider)}`
          : `Katalog lengkap ${providerName(provider)}, halaman demi halaman sampai habis.`}
      </p>

      <CategoryRail provider={provider} onOpenGenre={onOpenGenre} />

      {browse.data?.stale && (
        <div className="mt-3">
          <StaleBanner
            cachedAt={browse.data.cachedAt}
            onRefresh={retry}
            refreshing={browse.isFetching}
          />
        </div>
      )}

      {browse.isPending && page === 1 && (
        <LoadingRow label={`Memuat katalog ${providerName(provider)}…`} />
      )}
      {page === 1 && browse.data && browse.data.status !== "ok" && (
        <CatalogNotice
          status={browse.data.status}
          message={browse.data.message}
          onRetry={retry}
        />
      )}

      {items.length > 0 && (
        <div className="mt-4">
          <PosterGrid items={items} onOpen={onOpen} />
        </div>
      )}

      {browse.data?.status === "ok" &&
        items.length === 0 &&
        !browse.isPending && (
          <p className="py-10 text-center text-sm text-[var(--dim)]">
            Katalog {providerName(provider)} sedang kosong dari DramaBuzz. Coba
            provider lain di bagian atas.
          </p>
        )}

      {pageError && (
        <div className="mt-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
          <p className="text-sm text-[var(--dim)]">{pageError}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 min-h-11 rounded-full border border-[var(--border)] px-5 font-semibold text-[var(--text)]"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {items.length > 0 && hasMore && !pageError && (
        <button
          type="button"
          onClick={() => setPage((p) => p + 1)}
          disabled={browse.isFetching}
          className="mt-6 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
        >
          {browse.isFetching ? "Memuat…" : "Muat Lebih Banyak"}
        </button>
      )}
      {items.length > 0 && !hasMore && !browse.isFetching && !pageError && (
        <p className="mt-6 text-center text-sm text-[var(--dim)]">
          Semua {items.length} judul di {providerName(provider)} sudah
          ditampilkan.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Search & genre browse
// ---------------------------------------------------------------------------

function SearchView({
  provider,
  onOpen,
  onOpenGenre,
}: {
  provider: string;
  onOpen: (item: DramaItem) => void;
  onOpenGenre: (genre: string) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [keywordError, setKeywordError] = useState<string | null>(null);
  const categories = useProviderCategories(provider);
  // When the typed keyword IS one of the current provider's categories,
  // offer the category page directly — searching by category finds the
  // full filtered list, not just title matches.
  const matchedCategory =
    submitted.length > 0
      ? categories.find(
          (c) => c.name.toLowerCase() === submitted.trim().toLowerCase(),
        )
      : undefined;

  // One search fans out to every DramaBuzz provider at once; results come
  // back grouped per provider, and a provider that fails only marks its own
  // group below — the rest still show.
  const [bust, setBust] = useState(0);
  const retry = () => setBust((b) => b + 1);
  const results = useQuery({
    queryKey: ["searchAll", submitted, bust],
    queryFn: () =>
      api.searchAllProviders({ keyword: submitted, forceRefresh: bust > 0 }),
    enabled: submitted.length > 0,
    placeholderData: keepPreviousData,
  });

  const groups = results.data?.groups ?? [];
  const groupsWithItems = groups.filter((g) => g.items.length > 0);
  const failedGroups = groups.filter(
    (g) => g.status !== "ok" && g.items.length === 0,
  );
  // Verified catalog totals per provider, for the group headers — the
  // same directory query App already runs, so this reads from cache.
  const directory = useQuery({
    queryKey: ["providers"],
    queryFn: () => api.getProviders({}),
    staleTime: 5 * 60 * 1000,
  });
  const providerTotals = new Map(
    (
      directory.data?.status === "ok" &&
      directory.data.providers.length > 0
        ? directory.data.providers
        : FALLBACK_PROVIDERS
    ).map((p) => [p.slug, p]),
  );
  const groupTotalText = (slug: string): string => {
    const entry = providerTotals.get(slug);
    if (!entry) return "";
    if (entry.totalCount == null)
      return " · total tidak dilaporkan provider";
    return ` · dari total ${entry.totalApprox ? "~" : ""}${formatIdNumber(entry.totalCount)} judul`;
  };
  const emptyOkCount = groups.filter(
    (g) => g.status === "ok" && g.items.length === 0,
  ).length;

  return (
    <div className="px-4 pb-6 pt-4 sm:px-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!keyword.trim()) {
            setKeywordError("Ketik judul drama dulu, misalnya \"CEO\" atau \"cinta\".");
            return;
          }
          setKeywordError(null);
          setSubmitted(keyword.trim());
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--dim)]" />
          <input
            {...FIELDS.searchAllProviders.keyword}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Cari drama di semua provider…"
            aria-label="Kata kunci pencarian drama"
            className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pl-10 pr-3 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
        </div>
        <button
          type="submit"
          className="min-h-11 shrink-0 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
        >
          Cari
        </button>
      </form>
      {keywordError && <p className="mt-2 text-sm font-medium text-red-400">{keywordError}</p>}

      {/* Permanent category rail: visible before and after searching, so
          a genre page is always one tap away from Cari. */}
      <CategoryRail provider={provider} onOpenGenre={onOpenGenre} />

      {submitted.length === 0 && (
        <div className="py-14 text-center">
          <Search className="mx-auto h-9 w-9 text-[var(--dim)]" />
          <p className="mt-3 text-sm text-[var(--dim)]">
            Cari judul drama di semua provider DramaBuzz sekaligus — hasilnya
            dikelompokkan per provider.
          </p>
        </div>
      )}

      {submitted.length > 0 && results.isPending && (
        <LoadingRow label={`Mencari "${submitted}" di semua provider…`} />
      )}
      {submitted.length > 0 && results.data && results.data.status !== "ok" && (
        <CatalogNotice
          status={results.data.status}
          message={results.data.message}
          onRetry={retry}
        />
      )}
      {submitted.length > 0 && results.data?.status === "ok" && (
        <>
          {results.data.stale && (
            <div className="mt-4">
              <StaleBanner
                cachedAt={results.data.cachedAt}
                onRefresh={retry}
                refreshing={results.isFetching}
              />
            </div>
          )}
          {matchedCategory && (
            <button
              type="button"
              onClick={() => onOpenGenre(matchedCategory.name)}
              className="mt-4 flex min-h-11 w-full items-center justify-center rounded-full border border-[var(--accent)] px-4 text-sm font-bold text-[var(--text)]"
            >
              Lihat semua kategori "{matchedCategory.name}" di {providerName(provider)}
            </button>
          )}
          <p className="mt-5 text-sm text-[var(--dim)]">
            Menampilkan {results.data.totalResults} judul untuk "{submitted}"
            {groupsWithItems.length > 0 &&
              ` dari ${groupsWithItems.length} provider`}
          </p>
          {results.data.totalResults === 0 && (
            <p className="py-10 text-center text-sm text-[var(--dim)]">
              Tidak ada drama yang cocok di provider mana pun. Coba kata kunci
              lain.
            </p>
          )}
          {groupsWithItems.map((group) => (
            <section key={group.provider} className="mt-6">
              <h2 className="text-lg font-bold text-[var(--text)]">
                {group.name}
                <span className="ml-2 text-sm font-semibold text-[var(--dim)]">
                  {group.items.length} judul{groupTotalText(group.provider)}
                </span>
              </h2>
              <div className="mt-3">
                <PosterGrid items={group.items} onOpen={onOpen} />
              </div>
            </section>
          ))}
          {emptyOkCount > 0 && (
            <p className="mt-6 text-sm text-[var(--dim)]">
              {emptyOkCount} provider tidak punya judul yang cocok untuk kata
              ini.
            </p>
          )}
          {failedGroups.length > 0 && (
            <section className="mt-6">
              <h2 className="text-base font-bold text-[var(--text)]">
                Provider yang belum merespons
              </h2>
              <ul className="mt-2 space-y-1.5">
                {failedGroups.map((group) => (
                  <li key={group.provider} className="text-sm text-[var(--dim)]">
                    <span className="font-semibold text-[var(--text)]">
                      {group.name}
                    </span>
                    {groupTotalText(group.provider)}
                    {group.message ? ` — ${group.message}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function GenreView({
  provider,
  genre,
  onOpen,
  onBack,
}: {
  provider: string;
  genre: string;
  onOpen: (item: DramaItem) => void;
  onBack: () => void;
}) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DramaItem[]>([]);
  const [bust, setBust] = useState(0);
  const retry = () => setBust((b) => b + 1);
  const browse = useQuery({
    queryKey: ["genre", provider, genre, page, bust],
    queryFn: () =>
      api.browseGenre({ provider, genre, page, forceRefresh: bust > 0 }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const data = browse.data;
    // Skip the keepPreviousData placeholder (the previous page's payload
    // shown while the next scan loads) — consuming it would mark the new
    // page applied with zero fresh titles and freeze the list.
    if (!data || data.status !== "ok" || browse.isPlaceholderData) return;
    setItems((prev) => {
      const base = page === 1 ? [] : prev;
      const seen = new Set(base.map((i) => i.id));
      const fresh = data.items.filter((i) => !seen.has(i.id));
      return [...base, ...fresh];
    });
  }, [browse.data, browse.isPlaceholderData, page]);

  const genreName = genre;

  return (
    <div className="px-4 pb-6 pt-4 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1 font-semibold text-[var(--text)]"
        aria-label="Kembali ke beranda"
      >
        <ChevronLeft className="h-5 w-5" /> Beranda
      </button>
      <h1 className="mt-2 text-2xl font-extrabold text-[var(--text)] sm:text-3xl">
        {genreName} · {providerName(provider)}
      </h1>
      {items.length > 0 && (
        <p className="mt-1 text-sm text-[var(--dim)]">
          Menampilkan {items.length} judul
        </p>
      )}

      {browse.data?.stale && (
        <div className="mt-3">
          <StaleBanner
            cachedAt={browse.data.cachedAt}
            onRefresh={retry}
            refreshing={browse.isFetching}
          />
        </div>
      )}
      {browse.isPending && page === 1 && <LoadingRow label="Memuat drama…" />}
      {browse.data && browse.data.status !== "ok" && (
        <CatalogNotice
          status={browse.data.status}
          message={browse.data.message}
          onRetry={retry}
        />
      )}
      {items.length > 0 && (
        <div className="mt-4">
          <PosterGrid items={items} onOpen={onOpen} />
        </div>
      )}
      {browse.data?.status === "ok" && browse.data.hasMore && (
        <>
          {items.length === 0 && !browse.isPending && (
            <p className="mt-4 text-center text-sm text-[var(--dim)]">
              Belum ketemu di bagian katalog yang sudah discan — muat lebih
              banyak untuk melanjutkan pencarian genre ini.
            </p>
          )}
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={browse.isFetching}
            className="mt-6 min-h-11 w-full rounded-full border border-[var(--border)] font-semibold text-[var(--text)] disabled:opacity-50"
          >
            {browse.isFetching ? "Memuat…" : "Muat Lebih Banyak"}
          </button>
        </>
      )}
      {browse.data?.status === "ok" && !browse.data.hasMore && items.length === 0 && !browse.isPending && (
        <p className="py-10 text-center text-sm text-[var(--dim)]">
          Belum ada drama genre ini dari {providerName(provider)}. Coba provider lain.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Detail + episode list
// ---------------------------------------------------------------------------

function DetailView({
  provider,
  dramaId,
  fallback,
  memberToken,
  memberSubscribed,
  onBack,
  onWatch,
  onSubscribe,
  onOpenGenre,
  onOpenAlternate,
}: {
  provider: string;
  dramaId: string;
  fallback: DramaItem | null;
  memberToken: string | null;
  // Langganan aktif menurut sesi member (sudah diketahui sebelum daftar
  // episode selesai dimuat, jadi tombol Film Utuh tidak salah mengunci
  // member yang sah).
  memberSubscribed: boolean;
  onBack: () => void;
  onWatch: (episode: number, mode?: "episode" | "full") => void;
  onSubscribe: () => void;
  onOpenGenre: (genre: string) => void;
  onOpenAlternate: (alternate: AlternateProvider) => void;
}) {
  const queryClient = useQueryClient();
  const [favError, setFavError] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);
  const [providerLockMsg, setProviderLockMsg] = useState<string | null>(null);
  const download = useEpisodeDownload();
  const dlInfo = useMutation({
    mutationFn: async (ep: number) =>
      api.getDownloadInfo({
        provider,
        dramaId,
        episode: ep,
        memberToken: memberToken ?? undefined,
      }),
    onSuccess: (data, ep) => {
      if (data.status === "ok") {
        // When the provider's episode list carries an honest note
        // (RapidTV: one unmapped video per title), the saved file is
        // named after the entry's own label, not "Episode N".
        const epsData = queryClient.getQueryData<
          ApiResponse<typeof api, "getEpisodes">
        >(["episodes", provider, dramaId, memberToken ?? ""]);
        const label =
          epsData?.status === "ok" && epsData.note
            ? (epsData.episodes.find((e) => e.number === ep)?.title ?? undefined)
            : undefined;
        void download.start(
          {
            downloadUrl: data.downloadUrl,
            downloadKind: data.downloadKind,
            streamUrl: data.streamUrl,
            mediaSession: data.mediaSession,
          },
          detail.data?.drama?.title ?? fallback?.title ?? "Drama",
          ep,
          label,
        );
      } else if (data.status === "locked") {
        onSubscribe();
      } else {
        setDlError(data.message ?? "Unduhan belum bisa disiapkan. Coba lagi.");
      }
    },
    onError: () => setDlError("Gagal menyiapkan unduhan. Periksa koneksi lalu coba lagi."),
  });
  const detail = useQuery({
    queryKey: ["detail", provider, dramaId],
    queryFn: () => api.getDramaDetail({ provider, dramaId }),
  });
  const episodes = useQuery({
    queryKey: ["episodes", provider, dramaId, memberToken ?? ""],
    queryFn: () =>
      api.getEpisodes({
        provider,
        dramaId,
        page: 1,
        memberToken: memberToken ?? undefined,
      }),
  });
  const favState = useQuery({
    queryKey: ["isFavorite", provider, dramaId],
    queryFn: () => api.isFavorite({ provider, dramaId }),
  });

  // Sengaja TIDAK prefetch getPlayUrl untuk PEMUTARAN di sini: sesi
  // putar (terutama FlexTV) kedaluwarsa dalam hitungan menit, jadi URL
  // yang diambil saat halaman detail dibuka sering sudah mati saat
  // penonton menekan Tonton. WatchView selalu mengambil getPlayUrl
  // BARU saat Play ditekan, jadi sesi yang dipakai pemutar selalu
  // segar.
  //
  // Yang DIPANASKAN di sini hanya penyiapan file di server untuk
  // episode 1 pada provider berbasis file (mis. Melolo): file provider
  // harus didekripsi + diubah formatnya di server (~30 detik) sebelum
  // bisa diputar HP, dan hasil siapan disimpan server per URL file —
  // jadi memulai penyiapannya saat halaman detail dibuka membuat
  // ketukan Tonton sesudahnya langsung memutar, tanpa menunggu. Sesi
  // pemanasan ini tidak dipakai untuk memutar; WatchView tetap
  // mengambil sesi segarnya sendiri.
  const warmedRef = useRef(false);
  useEffect(() => {
    if (warmedRef.current) return;
    if (!episodes.data || episodes.data.status !== "ok") return;
    warmedRef.current = true;
    void (async () => {
      try {
        const r = await api.getPlayUrl({
          provider,
          dramaId,
          episode: 1,
          memberToken: memberToken ?? undefined,
        });
        if (r.status === "ok" && r.downloadKind === "mp4" && r.mediaSession) {
          await api.prepareMediaFile({ session: r.mediaSession });
        }
      } catch {
        // Pemanasan diam-diam: pemutar tetap berfungsi tanpa ini.
      }
    })();
  }, [episodes.data, provider, dramaId]);
  const toggleFav = useMutation({
    mutationFn: async () => {
      const d = detail.data?.drama;
      return api.toggleFavorite({
        provider,
        dramaId,
        title: d?.title ?? fallback?.title ?? "Drama",
        cover: d?.cover ?? fallback?.cover ?? null,
        rating: d?.rating ?? fallback?.rating ?? null,
        episodes: d?.episodes ?? fallback?.episodes ?? null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["isFavorite", provider, dramaId] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
    onError: () => setFavError("Gagal menyimpan favorit. Coba lagi."),
  });

  const drama = detail.data?.drama ?? (fallback ? { ...fallback, synopsis: null, year: null, status: null } : null);
  const eps = episodes.data;
  const subscribed = memberSubscribed || (eps?.subscribed ?? false);
  const freeCount = eps?.freePreviewEpisodes ?? 2;
  // Episodes the PROVIDER itself locks (iDrama 2+: its own coins, not
  // the site's subscription) render locked for everyone; tapping one
  // shows the provider's honest explanation, never the subscribe pitch.
  const providerLockedFrom = eps?.providerLockedFrom ?? null;
  const providerLockMessage = eps?.providerLockMessage ?? null;
  // A provider whose episode list carries an honest note and exactly
  // one titled entry (RapidTV's single title video) gets a wide
  // labelled button instead of a numbered episode grid — that video
  // is not a confirmed "Episode 1" and is never presented as one.
  const singleVideo =
    eps?.status === "ok" && eps.note != null && eps.episodes.length === 1
      ? (eps.episodes[0] ?? null)
      : null;
  const singleDlBusy =
    (dlInfo.isPending && dlInfo.variables === 1) ||
    (download.state?.episode === 1 && download.state.phase === "preparing");
  const singleDlReady =
    download.state?.episode === 1 &&
    download.state.phase === "ready" &&
    download.state.fileUrl != null;

  return (
    <div className="pb-6">
      <div className="px-4 pt-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/5 bg-[var(--surface)]">
          <CoverImg
            src={drama?.cover ?? null}
            title={drama?.title ?? "Drama"}
            className="h-72 w-full object-[center_22%] sm:h-96"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070714]/90 via-transparent to-black/25" />
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="px-4 pt-5 sm:px-6">
        {detail.isPending && !drama && <LoadingRow label="Memuat detail drama…" />}
        {detail.data && detail.data.status !== "ok" && !drama && (
          <CatalogNotice
            status={detail.data.status}
            message={detail.data.message}
            onRetry={() => detail.refetch()}
          />
        )}
        {drama && (
          <>
            <h1 className="max-w-3xl text-2xl font-extrabold leading-tight text-[var(--text)] sm:text-4xl">{drama.title}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
              <RatingBadge rating={drama.rating} />
              {singleVideo ? (
                <span>Episode 1 tersedia di {providerName(provider)}</span>
              ) : (
                drama.episodes != null && <span>{drama.episodes} episode</span>
              )}
              {"year" in drama && drama.year != null && <span>{drama.year}</span>}
              {"status" in drama && drama.status && <span className="capitalize">{drama.status}</span>}
              <span>{providerName(provider)}</span>
            </p>
            {drama.genre && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Genre drama ini — ketuk untuk melihat genre yang sama">
                {drama.genre
                  .split(",")
                  .map((g) => g.trim())
                  .filter(Boolean)
                  .map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onOpenGenre(g)}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-soft)]"
                    >
                      {g}
                    </button>
                  ))}
              </div>
            )}
            {"synopsis" in drama && drama.synopsis && (
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--dim)]">{drama.synopsis}</p>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => onWatch(1)}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-6 font-bold text-[var(--on-accent)] sm:flex-none sm:px-8"
              >
                <Play className="h-5 w-5 fill-current" />{" "}
                {singleVideo?.title
                  ? `Tonton ${singleVideo.title}`
                  : "Tonton Per Episode"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFavError(null);
                  toggleFav.mutate();
                }}
                disabled={toggleFav.isPending}
                aria-label={favState.data?.favorited ? "Hapus dari favorit" : "Simpan ke favorit"}
                className="flex min-h-11 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--accent)] disabled:opacity-50"
              >
                {favState.data?.favorited ? (
                  <BookmarkCheck className="h-5 w-5 text-[var(--accent-soft)]" />
                ) : (
                  <Bookmark className="h-5 w-5" />
                )}
              </button>
            </div>
            {favError && <p className="mt-2 text-sm font-medium text-red-400">{favError}</p>}
            {!singleVideo && providerLockedFrom == null && (
              <button
                type="button"
                onClick={() => (subscribed ? onWatch(1, "full") : onSubscribe())}
                aria-label={
                  subscribed
                    ? "Tonton Film Utuh tanpa episode, dari awal sampai tamat"
                    : "Film Utuh khusus member, buka halaman langganan"
                }
                className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--gold)]/40 bg-gradient-to-r from-[#2a1e05] via-[var(--surface)] to-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--gold)] sm:max-w-xl"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--gold)] text-black">
                  {subscribed ? (
                    <Clapperboard className="h-6 w-6" />
                  ) : (
                    <Lock className="h-6 w-6" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-bold text-[var(--text)]">
                    Film Utuh — Tanpa Episode
                    <span className="rounded-full bg-[var(--gold)] px-2 py-0.5 text-[11px] font-extrabold text-black">
                      KHUSUS MEMBER
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-[var(--dim)]">
                    {subscribed
                      ? "Nonton dari awal sampai tamat dalam satu putaran — bagian berikutnya menyambung otomatis, tanpa pilih episode."
                      : "Nonton dari awal sampai tamat dalam satu putaran, tanpa pilih episode. Khusus member aktif Rp35.000/bulan — ketuk untuk langganan."}
                  </span>
                </span>
                <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-[var(--dim)]" />
              </button>
            )}
          </>
        )}

        <h2 className="mt-7 text-lg font-bold text-[var(--text)]">
          {eps?.note
            ? "Episode Tersedia"
            : `Episode${eps?.totalEpisodes != null ? ` (${eps.totalEpisodes})` : ""}`}
        </h2>
        {eps?.note ? (
          <div className="mt-2 rounded-[var(--radius)] bg-[var(--surface)] p-3">
            <p className="text-sm leading-relaxed text-[var(--dim)]">{eps.note}</p>
            {eps.alternateProvider && (
              <AlternateButton
                alternate={eps.alternateProvider}
                onOpen={onOpenAlternate}
              />
            )}
          </div>
        ) : eps?.providerLockMessage ? (
          <div className="mt-2 rounded-[var(--radius)] bg-[var(--surface)] p-3">
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              {eps.providerLockMessage}
            </p>
            {eps.alternateProvider && (
              <AlternateButton
                alternate={eps.alternateProvider}
                onOpen={onOpenAlternate}
              />
            )}
          </div>
        ) : !subscribed ? (
          <p className="mt-1 text-sm text-[var(--dim)]">
            Episode 1–{freeCount} gratis. Sisanya terbuka dengan langganan Rp35.000/bulan.{" "}
            <button type="button" onClick={onSubscribe} className="font-bold text-[var(--gold)] underline">
              Langganan sekarang
            </button>
          </p>
        ) : null}
        {episodes.isPending && <LoadingRow label="Memuat episode…" />}
        {eps && eps.status !== "ok" && (
          <CatalogNotice
            status={eps.status}
            message={eps.message}
            onRetry={() => episodes.refetch()}
          />
        )}
        {eps?.status === "ok" && (
          <>
            {singleVideo ? (
              <div className="mt-3 flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => onWatch(singleVideo.number)}
                  aria-label={`Tonton ${singleVideo.title ?? "Episode 1"}`}
                  className="flex min-h-12 flex-1 items-center gap-3 rounded-[var(--radius)] bg-[var(--surface-2)] px-4 py-2 text-left"
                >
                  <Play className="h-5 w-5 shrink-0 fill-current text-[var(--accent)]" />
                  <span className="min-w-0">
                    <span className="block font-bold text-[var(--text)]">
                      {singleVideo.title}
                    </span>
                    {singleVideo.duration && (
                      <span className="block text-xs text-[var(--dim)]">
                        Durasi {singleVideo.duration}
                      </span>
                    )}
                  </span>
                </button>
                {singleDlReady && download.state?.fileUrl ? (
                  <a
                    href={download.state.fileUrl}
                    download={download.state.filename}
                    aria-label={`Unduh ${singleVideo.title ?? "Episode 1"}`}
                    className="flex w-12 items-center justify-center rounded-[var(--radius)] bg-[var(--accent)] text-white"
                  >
                    <Download className="h-5 w-5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDlError(null);
                      dlInfo.mutate(singleVideo.number);
                    }}
                    disabled={singleDlBusy}
                    aria-label={`Download ${singleVideo.title ?? "Episode 1"}`}
                    className="flex w-12 items-center justify-center rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] disabled:opacity-60"
                  >
                    {singleDlBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Download className="h-5 w-5" />
                    )}
                  </button>
                )}
              </div>
            ) : (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {eps.episodes.map((ep) => {
                const pLocked =
                  providerLockedFrom != null && ep.number >= providerLockedFrom;
                const locked =
                  pLocked || (!subscribed && (ep.number > freeCount || ep.locked));
                const dlBusy =
                  (dlInfo.isPending && dlInfo.variables === ep.number) ||
                  (download.state?.episode === ep.number &&
                    download.state.phase === "preparing");
                const dlReady =
                  download.state?.episode === ep.number &&
                  download.state.phase === "ready" &&
                  download.state.fileUrl != null;
                return (
                  <div key={ep.number} className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        pLocked
                          ? setProviderLockMsg(providerLockMessage)
                          : locked
                            ? onSubscribe()
                            : onWatch(ep.number)
                      }
                      aria-label={
                        pLocked
                          ? `Episode ${ep.number} terkunci di provider`
                          : locked
                            ? `Episode ${ep.number} terkunci, buka halaman langganan`
                            : `Tonton episode ${ep.number}`
                      }
                      className={`relative flex min-h-11 w-full items-center justify-center rounded-xl border text-sm font-bold transition-colors ${
                        locked
                          ? "border-[var(--border)] bg-[var(--surface)] text-[var(--faint)]"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--accent)]"
                      }`}
                    >
                      {ep.number}
                      {locked && <Lock className="absolute right-1 top-1 h-3 w-3 text-[var(--gold)]" />}
                    </button>
                    {!locked &&
                      (dlReady && download.state?.fileUrl ? (
                        <a
                          href={download.state.fileUrl}
                          download={download.state.filename}
                          aria-label={`Unduh episode ${ep.number}`}
                          className="absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDlError(null);
                            dlInfo.mutate(ep.number);
                          }}
                          disabled={dlBusy}
                          aria-label={`Download episode ${ep.number}`}
                          className="absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white disabled:opacity-60"
                        >
                          {dlBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
            )}
            {download.state?.phase === "preparing" && (
              <p className="mt-3 flex items-center gap-2 text-sm text-[var(--dim)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyiapkan unduhan{" "}
                {singleVideo
                  ? (singleVideo.title ?? "video")
                  : `Episode ${download.state.episode}`}{" "}
                di server…
              </p>
            )}
            {download.state?.phase === "ready" && (
              <p className="mt-3 text-sm text-[var(--dim)]">
                {singleVideo
                  ? (singleVideo.title ?? "Video")
                  : `Episode ${download.state.episode}`}{" "}
                siap diunduh — unduhan dimulai otomatis; kalau tidak mulai,
                ketuk ikon unduh ungu di sampingnya.
              </p>
            )}
            {(dlError || download.state?.error) && (
              <p className="mt-3 text-sm font-medium text-red-400">
                {dlError ?? download.state?.error}
              </p>
            )}
            {providerLockMsg && (
              <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--dim)]">
                {providerLockMsg}
              </p>
            )}
          </>
        )}
        {eps?.status === "ok" && eps.episodes.length === 0 && (
          <p className="py-6 text-sm text-[var(--dim)]">Daftar episode belum tersedia dari provider ini.</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Watch / player
// ---------------------------------------------------------------------------

type AudioOption = {
  key: string;
  code: string;
  label: string;
  // Index into the live track list (hls.js audioTracks or the native
  // AudioTrackList); -1 when the option is display-only (single baked-in
  // audio whose language the manifest does not name).
  trackIndex: number;
};

type QualityOption = {
  key: string;
  label: string;
  // hls.js level index; -1 = Otomatis (ABR); -2 = display-only (a plain
  // media file serves exactly one rendition — nothing to switch).
  level: number;
};

function Player({
  src,
  streamKind,
  serverQualities,
  provider,
  dramaId,
  episode,
  subtitles,
  audioLanguages,
  mediaSession,
  memberToken,
  onRetry,
  fullMovie,
  autoPlay,
  onEnded,
}: {
  src: string;
  streamKind: "hls" | "file";
  serverQualities: string[];
  provider: string;
  dramaId: string;
  episode: number;
  subtitles: { lang: string; label: string }[];
  audioLanguages: { code: string; name: string }[];
  memberToken: string | null;
  // Server media session for this episode: every stream byte reaches the
  // browser through this site's server, never from a provider host.
  mediaSession: string | null;
  // Asks the parent to re-resolve the stream (fresh media session) when
  // the viewer taps Coba Lagi.
  onRetry?: () => void;
  // Mode Film Utuh (khusus member): subtitle ikut digerbang member di server.
  fullMovie?: boolean;
  // Putar otomatis begitu bisa diputar (sambungan antar-bagian Film Utuh).
  autoPlay?: boolean;
  // Bagian ini selesai diputar sampai akhir.
  onEnded?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [audioOptions, setAudioOptions] = useState<AudioOption[]>([]);
  const [audioKey, setAudioKey] = useState<string>("");
  // "off" = tanpa subtitle; otherwise the provider's lang code for the track.
  const [subtitleLang, setSubtitleLang] = useState<string>("off");
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const [qualityOptions, setQualityOptions] = useState<QualityOption[]>([]);
  const [qualityKey, setQualityKey] = useState<string>("auto");
  const [buffering, setBuffering] = useState(true);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  // Sesi putar FlexTV mati cepat (auth provider < ~8 menit): pemutar
  // harus bisa membuang sesi basi dan minta sesi baru (onRetry =
  // WatchView memanggil getPlayUrl ulang) tanpa kehilangan posisi
  // penonton. positionRef menyimpan detik terakhir yang terputar;
  // refreshAttemptsRef membatasi refresh otomatis sampai 2x per episode
  // supaya stream yang memang rusak tetap menampilkan error jelas,
  // bukan berputar tanpa henti.
  const positionRef = useRef(0);
  const refreshAttemptsRef = useRef(0);
  const refreshingSessionRef = useRef(false);
  const [sessionRefreshing, setSessionRefreshing] = useState(false);
  // True while the server is still preparing this episode's file in the
  // background (Melolo: decrypt + transcode, ~30 s the first time). The
  // overlay then honestly says "Menyiapkan video…" instead of
  // "Memuat video…", and the watchdog leaves the pipeline alone —
  // preparation in progress is progress, not a stalled stream.
  const [preparingFile, setPreparingFile] = useState(false);

  // Episode baru mulai dari awal dengan anggaran refresh yang baru.
  useEffect(() => {
    positionRef.current = 0;
    refreshAttemptsRef.current = 0;
    refreshingSessionRef.current = false;
    setSessionRefreshing(false);
  }, [provider, dramaId, episode]);

  // Default subtitle: Indonesian when the provider offers it for this
  // episode, otherwise off. Reset whenever the episode changes.
  useEffect(() => {
    const indo = subtitles.find((s) => isIndonesianLang(s.lang));
    setSubtitleLang(indo ? indo.lang : "off");
  }, [src, subtitles]);

  // The subtitle file for the current selection, converted to WebVTT by the
  // server (providers serve SRT, which a <track> element cannot render).
  const subtitleTrack = useQuery({
    queryKey: ["subtitleTrack", provider, dramaId, episode, subtitleLang, memberToken ?? "", fullMovie ? "full" : "eps"],
    queryFn: () =>
      api.getSubtitleTrack({
        provider,
        dramaId,
        episode,
        lang: subtitleLang,
        memberToken: memberToken ?? undefined,
        fullMovie: fullMovie || undefined,
      }),
    enabled: subtitleLang !== "off",
  });

  useEffect(() => {
    if (subtitleLang === "off") {
      setSubtitleUrl(null);
      return;
    }
    const vtt = subtitleTrack.data?.status === "ok" ? subtitleTrack.data.vtt : null;
    if (!vtt) {
      setSubtitleUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));
    setSubtitleUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [subtitleLang, subtitleTrack.data]);

  // Keep the chosen track visible (browsers default new tracks to hidden).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !subtitleUrl) return;
    const apply = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        const track = video.textTracks[i];
        if (track) track.mode = "showing";
      }
    };
    apply();
    const timer = window.setTimeout(apply, 350);
    return () => window.clearTimeout(timer);
  }, [subtitleUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;
    let failures = 0;
    let failed = false;
    let detachNative: (() => void) | null = null;
    setAudioOptions([]);
    setAudioKey("");
    setQualityOptions([]);
    setQualityKey("auto");
    setPlayerError(null);
    setBuffering(true);
    setPreparingFile(false);

    // Sesi baru baru saja tiba setelah refresh otomatis: bersihkan
    // penanda "sedang refresh" supaya kegagalan berikutnya boleh
    // refresh lagi (sampai batas 2x per episode).
    const wasResumingSession = refreshingSessionRef.current;
    if (wasResumingSession) {
      refreshingSessionRef.current = false;
      setSessionRefreshing(false);
    }

    let watchdog1: number | null = null;
    let watchdog2: number | null = null;
    const clearWatchdogs = () => {
      if (watchdog1 != null) window.clearTimeout(watchdog1);
      watchdog1 = null;
      if (watchdog2 != null) window.clearTimeout(watchdog2);
      watchdog2 = null;
    };
    let cancelled = false;
    const onWaiting = () => setBuffering(true);
    const onPlaying = () => {
      setBuffering(false);
      clearWatchdogs();
    };
    const onCanPlay = () => {
      setBuffering(false);
      clearWatchdogs();
      if (autoPlay) {
        video.play().catch(() => {
          // Autoplay ditolak peramban: penonton mengetuk play sendiri.
        });
      }
    };
    // Lacak posisi terakhir supaya refresh sesi bisa melanjutkan dari
    // titik yang sama, bukan dari awal episode.
    const onTimeUpdate = () => {
      if (Number.isFinite(video.currentTime) && video.currentTime > 0) {
        positionRef.current = video.currentTime;
      }
    };
    // Cari ke posisi tersimpan begitu metadata tersedia, lalu lanjutkan
    // memutar bila pemutaran memang sudah berjalan sebelum sesi
    // diperbarui. Tanpa posisi tersimpan (pos <= 2) ini no-op.
    const resumeFromSavedPosition = () => {
      const pos = positionRef.current;
      if (pos <= 2) return;
      if (
        Number.isFinite(video.duration) &&
        video.duration > 0 &&
        pos >= video.duration - 2
      ) {
        return;
      }
      try {
        video.currentTime = pos;
      } catch {
        // metadata belum siap; loadedmetadata berikutnya mencoba lagi
      }
      if (wasResumingSession) {
        video.play().catch(() => {
          // autoplay ditolak peramban: penonton mengetuk play sendiri,
          // posisi tetap terjaga
        });
      }
    };
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("canplay", onCanPlay);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("loadedmetadata", resumeFromSavedPosition);

    const fail = (message: string) => {
      failed = true;
      clearWatchdogs();
      setBuffering(false);
      setPlayerError(message);
    };
    // Buang sesi yang kedaluwarsa dan minta sesi baru ke parent
    // (getPlayUrl baru). False bila tidak ada jalan refresh (tanpa
    // onRetry, sedang refresh, atau sudah 2x) — pemanggil lalu
    // menampilkan error yang jelas.
    const requestFreshSession = (): boolean => {
      if (
        !onRetry ||
        refreshingSessionRef.current ||
        refreshAttemptsRef.current >= 2
      ) {
        return false;
      }
      refreshAttemptsRef.current += 1;
      refreshingSessionRef.current = true;
      setSessionRefreshing(true);
      setPlayerError(null);
      setBuffering(true);
      onRetry();
      return true;
    };
    // True while a server-side prepare (file copy / decrypt /
    // transcode / native playlist) is still running in the background
    // for this episode. While it is, the watchdog must NOT refresh the
    // session or give up: the prepare is keyed by the file itself on
    // the server, so a new session would only restart the wait, and
    // the old behaviour looped forever on "Memuat video…" for files
    // whose preparation takes ~30 s (Melolo).
    let prepareActive = false;
    // Watchdog: bila pipeline tidak menghasilkan apa pun yang bisa
    // diputar dalam 25 detik, kemungkinan sesi sudah kedaluwarsa
    // sebelum manifest sempat dimuat (macet di "Memuat video…") —
    // coba sesi baru dulu, jangan langsung jalan buntu.
    const onWatchdog = (final: boolean) => {
      if (failed) return;
      if (video.readyState >= 2 || video.duration > 0) return;
      if (prepareActive) {
        // Penyiapan di server masih berjalan — itu kemajuan nyata.
        // Periksa lagi nanti; polling prepare sendiri yang membatasi
        // total waktu tunggu dan menampilkan error bila gagal.
        watchdog2 = window.setTimeout(() => onWatchdog(true), 20000);
        return;
      }
      if (refreshingSessionRef.current) {
        if (!final) {
          watchdog2 = window.setTimeout(() => onWatchdog(true), 20000);
          return;
        }
        // Sesi baru tak kunjung tiba (refetch gagal/lambat): tampilkan
        // error jelas; bila sesi baru akhirnya tiba, effect berjalan
        // ulang dan error ini terhapus.
        fail(
          "Sesi putar tidak bisa diperbarui. Ketuk Coba Lagi untuk memuat ulang episode ini.",
        );
        return;
      }
      if (!final && requestFreshSession()) {
        watchdog2 = window.setTimeout(() => onWatchdog(true), 20000);
        return;
      }
      fail(
        "Stream video terlalu lama dimuat. Coba lagi sebentar, atau periksa koneksimu.",
      );
    };
    // Direct files (MP4) and native-HLS playback run from copies the
    // server prepared on this site's own origin (prepareMediaFile /
    // prepareNativePlaylist) — the element never loads a provider URL.
    const attachPrepared = (
      prepare: () => Promise<{
        status: string;
        message: string | null;
        fileUrl: string | null;
      }>,
    ) => {
      if (!mediaSession) {
        fail("Sesi putar tidak tersedia. Muat ulang halaman lalu coba lagi.");
        return;
      }
      setBuffering(true);
      // The server prepares the file as a background job: the first
      // call starts it, later calls report "preparing" until the file
      // is stored. Poll patiently (the job is keyed by the file on the
      // server, so polling never restarts the work) with a generous
      // cap; the watchdog leaves this loop alone via prepareActive.
      prepareActive = true;
      setPreparingFile(true);
      const deadline = Date.now() + 240000;
      let transientErrors = 0;
      const poll = async (): Promise<void> => {
        for (;;) {
          let res: {
            status: string;
            message: string | null;
            fileUrl: string | null;
          } | null = null;
          try {
            res = await prepare();
          } catch {
            res = null;
          }
          if (cancelled) return;
          if (res && res.status === "ok" && res.fileUrl) {
            prepareActive = false;
            setPreparingFile(false);
            video.src = res.fileUrl;
            video.load();
            return;
          }
          if (res && res.status === "preparing") {
            transientErrors = 0;
            if (Date.now() > deadline) {
              prepareActive = false;
              setPreparingFile(false);
              fail(
                "Server terlalu lama menyiapkan video ini. Ketuk Coba Lagi untuk melanjutkan penyiapan.",
              );
              return;
            }
            await new Promise((r) => window.setTimeout(r, 2500));
            if (cancelled) return;
            continue;
          }
          // api_error. Sesi kedaluwarsa → minta sesi baru (penyiapan
          // di server tidak ikut hilang, ia dihitung per file).
          // Kesalahan lain biasanya sesaat (satu irisan penyiapan
          // gagal): polling beberapa kali lagi dulu — irisan di
          // server berlanjut dari tahap terakhir — sebelum menyerah.
          const sessionExpired =
            res?.message != null && res.message.includes("kedaluwarsa");
          if (!sessionExpired && transientErrors < 5) {
            transientErrors += 1;
            await new Promise((r) => window.setTimeout(r, 3000));
            if (cancelled) return;
            continue;
          }
          prepareActive = false;
          setPreparingFile(false);
          if (!requestFreshSession()) {
            fail(
              res?.message ??
                "Stream tidak bisa disiapkan dari server. Coba lagi sebentar.",
            );
          }
          return;
        }
      };
      void poll();
    };
    const attachFile = () =>
      attachPrepared(() =>
        api.prepareMediaFile({ session: mediaSession ?? "" }),
      );
    const attachNativeHls = () =>
      attachPrepared(() =>
        api.prepareNativePlaylist({ session: mediaSession ?? "" }),
      );
    const onNativeError = () => {
      if (video.error && video.readyState < 2) {
        fail(
          "Stream tidak bisa dimuat. Periksa koneksi lalu coba lagi.",
        );
      }
    };
    // A media playlist carries no resolution in its manifest; once the
    // element knows the real frame size, label the single quality with it.
    const onQualityMeta = () => {
      const vh = video.videoHeight;
      if (vh > 0) {
        setQualityOptions((prev) =>
          prev.map((o) =>
            o.key === "only" && o.label === "Kualitas bawaan"
              ? { ...o, label: `${vh}p` }
              : o,
          ),
        );
      }
    };
    video.addEventListener("loadedmetadata", onQualityMeta);

    const adoptTracks = (
      tracks: { name?: string; lang?: string }[],
      currentIndex: number,
    ) => {
      if (tracks.length === 0) return;
      const options = tracks.map((t, i) => {
        const code = t.lang ?? t.name ?? "";
        return {
          key: `track-${i}`,
          code,
          label: langLabel(code, t.name),
          trackIndex: i,
        };
      });
      setAudioOptions(options);
      // Prefer the Indonesian dub when the stream carries one.
      const indoIdx = options.findIndex((o) => isIndonesianLang(o.code));
      const initialIdx =
        indoIdx >= 0 ? indoIdx : currentIndex >= 0 ? currentIndex : 0;
      const initial = options[initialIdx];
      if (initial) {
        setAudioKey(initial.key);
        if (initialIdx !== currentIndex) {
          if (hls) hls.audioTrack = initialIdx;
          const nativeTracks = (
            video as HTMLVideoElement & {
              audioTracks?: {
                length: number;
                [index: number]: { enabled: boolean };
              };
            }
          ).audioTracks;
          if (nativeTracks) {
            for (let i = 0; i < nativeTracks.length; i++) {
              const nt = nativeTracks[i];
              if (nt) nt.enabled = i === initialIdx;
            }
          }
        }
      }
    };

    if (streamKind === "hls" && Hls.isSupported()) {
      // Main-thread demuxing (no blob worker — worker creation is blocked
      // in some WebViews, which silently stalled playback), start at the
      // lowest level so video appears fast, then let ABR ramp up; bounded
      // buffers keep the preload light instead of pulling every variant.
      hls = new Hls({
        enableWorker: false,
        startLevel: 0,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        manifestLoadingMaxRetry: 2,
        levelLoadingMaxRetry: 3,
        fragLoadingMaxRetry: 3,
        // Every playlist/segment/key request goes through the server
        // proxy (media session), never to the provider host directly.
        ...(mediaSession ? { loader: makeProxyLoader(mediaSession) } : {}),
      });
      hlsRef.current = hls;
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_event, data) => {
        adoptTracks(
          data.audioTracks.map((t) => ({ name: t.name, lang: t.lang })),
          hls?.audioTrack ?? -1,
        );
      });
      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const seen = new Set<string>();
        const opts: QualityOption[] = [];
        (data.levels ?? []).forEach((lv, i) => {
          const label =
            lv.height > 0
              ? `${lv.height}p`
              : lv.bitrate >= 100000
                ? `${Math.round(lv.bitrate / 1000)} kbps`
                : "Kualitas bawaan";
          if (seen.has(label)) return;
          seen.add(label);
          opts.push({ key: `level-${i}`, label, level: i });
        });
        if (opts.length > 1) {
          setQualityOptions([
            { key: "auto", label: "Otomatis", level: -1 },
            ...opts,
          ]);
          setQualityKey("auto");
        } else if (opts.length === 1 && opts[0]) {
          // A media playlist (e.g. FlexTV) has exactly one real quality —
          // offer just that one, honestly.
          setQualityOptions([{ ...opts[0], key: "only" }]);
          setQualityKey("only");
        }
        // Manifest baru (termasuk setelah refresh sesi) dimuat lewat
        // proxy dengan sesi ini SEBELUM segmen mana pun — urutan itu
        // yang membuat segmen FlexTV dikenali server. Lanjutkan dari
        // posisi terakhir bila ini hasil refresh sesi.
        resumeFromSavedPosition();
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        // Sesi baru sedang dalam perjalanan: abaikan error dari
        // instance lama sampai effect berjalan ulang dengan sesi baru.
        if (refreshingSessionRef.current) return;
        failures += 1;
        if (failures === 1) {
          try {
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls?.recoverMediaError();
            } else {
              hls?.startLoad();
            }
          } catch {
            // instance already gone; the next failure surfaces the error
          }
          return;
        }
        if (failures === 2) {
          // Sesi (auth provider) kemungkinan kedaluwarsa di tengah
          // jalan: buang hls.js, minta sesi baru, lanjutkan dari posisi
          // terakhir. Loader baru memakai sesi baru dan memuat manifest
          // lewat proxy sebelum segmen mana pun.
          if (requestFreshSession()) {
            const inst = hls;
            hls = null;
            if (hlsRef.current === inst) hlsRef.current = null;
            inst?.destroy();
            return;
          }
          const inst = hls;
          hls = null;
          if (hlsRef.current === inst) hlsRef.current = null;
          inst?.destroy();
          fail(
            "Sesi putar sudah kedaluwarsa dan tidak bisa diperbarui otomatis. Ketuk Coba Lagi untuk memuat ulang episode ini.",
          );
          return;
        }
        fail(
          "Stream video gagal dimuat. Coba lagi sebentar, atau periksa koneksimu.",
        );
      });
    } else if (streamKind === "hls") {
      // Native HLS (no MSE — mis. WebView iOS): the element plays a
      // playlist whose segments the server copied to this site's own
      // storage (prepareNativePlaylist); audio renditions surface on
      // its own AudioTrackList once metadata is in. Jalan ini hanya
      // dipakai bila peramban memang bisa memutar HLS native — bila
      // tidak bisa, jangan diam-diam gagal: beri pesan jelas dan
      // sarankan Chrome (tombol Coba Lagi tetap tersedia di overlay).
      if (!video.canPlayType("application/vnd.apple.mpegurl")) {
        fail(
          "Peramban ini tidak mendukung pemutaran video ini. Coba buka website ini di Chrome, lalu putar lagi episodenya.",
        );
      } else {
        attachNativeHls();
        const onMeta = () => {
          const nativeTracks = (
            video as HTMLVideoElement & {
              audioTracks?: {
                length: number;
                [index: number]: { enabled: boolean; language?: string; label?: string };
              };
            }
          ).audioTracks;
          if (nativeTracks && nativeTracks.length > 0) {
            const list: { name?: string; lang?: string }[] = [];
            let current = -1;
            for (let i = 0; i < nativeTracks.length; i++) {
              const nt = nativeTracks[i];
              if (!nt) continue;
              list.push({ name: nt.label, lang: nt.language });
              if (nt.enabled) current = i;
            }
            adoptTracks(list, current);
          }
        };
      video.addEventListener("loadedmetadata", onMeta);
      detachNative = () => video.removeEventListener("loadedmetadata", onMeta);
      video.addEventListener("error", onNativeError);
      }
    } else {
      // Plain media file: play the server-prepared copy on this origin.
      attachFile();
      video.addEventListener("error", onNativeError);
    }
    // Watchdog: bila pipeline tidak menghasilkan apa pun yang bisa
    // diputar dalam 25 detik, coba sesi baru dulu (kemungkinan sesi
    // kedaluwarsa sebelum manifest dimuat) sebelum menampilkan error.
    watchdog1 = window.setTimeout(() => onWatchdog(false), 25000);

    return () => {
      cancelled = true;
      clearWatchdogs();
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("loadedmetadata", resumeFromSavedPosition);
      video.removeEventListener("loadedmetadata", onQualityMeta);
      video.removeEventListener("error", onNativeError);
      detachNative?.();
      hls?.destroy();
      if (hlsRef.current === hls) hlsRef.current = null;
    };
  }, [src, streamKind, reloadNonce, mediaSession]);

  // Fall back to the server-read manifest audio list when the player itself
  // exposes no track list (e.g. metadata not ready yet).
  const effectiveAudioOptions: AudioOption[] =
    audioOptions.length > 0
      ? audioOptions
      : audioLanguages.map((a, i) => ({
          key: `server-${i}`,
          code: a.code,
          label: langLabel(a.code, a.name),
          trackIndex: -1,
        }));

  const onAudioChange = (key: string) => {
    setAudioKey(key);
    const option = effectiveAudioOptions.find((o) => o.key === key);
    if (!option || option.trackIndex < 0) return;
    if (hlsRef.current) {
      hlsRef.current.audioTrack = option.trackIndex;
      return;
    }
    const video = videoRef.current;
    const nativeTracks = (
      video as (HTMLVideoElement & {
        audioTracks?: {
          length: number;
          [index: number]: { enabled: boolean };
        };
      }) | null
    )?.audioTracks;
    if (nativeTracks) {
      for (let i = 0; i < nativeTracks.length; i++) {
        const nt = nativeTracks[i];
        if (nt) nt.enabled = i === option.trackIndex;
      }
    }
  };

  const onSubtitleChange = (value: string) => {
    setSubtitleLang(value);
  };

  const onQualityChange = (key: string) => {
    setQualityKey(key);
    const option = qualityOptions.find((o) => o.key === key);
    if (!option || !hlsRef.current) return;
    // A level index locks that rendition; -1 hands control back to ABR
    // (Otomatis), which still starts low and ramps with the connection.
    hlsRef.current.currentLevel = option.level;
  };

  // Plain media files serve one rendition: show the quality the server
  // actually picked for the stream (its 720p variant when offered) as a
  // display-only option instead of pretending it can be switched.
  const servedQuality = serverQualities.includes("720")
    ? "720"
    : (serverQualities[serverQualities.length - 1] ?? "720");
  const fileQualityOptions: QualityOption[] =
    streamKind === "file" && serverQualities.length > 0
      ? [{ key: "file", label: `${servedQuality}p`, level: -2 }]
      : [];
  const shownQualityOptions =
    qualityOptions.length > 0 ? qualityOptions : fileQualityOptions;
  const qualityValue = shownQualityOptions.some((o) => o.key === qualityKey)
    ? qualityKey
    : (shownQualityOptions[0]?.key ?? "auto");

  const selectedSubtitle =
    subtitleLang === "off"
      ? null
      : (subtitles.find((s) => s.lang === subtitleLang) ?? null);

  return (
    <div>
      <div className="relative">
        <video
          ref={videoRef}
          controls
          playsInline
          autoPlay={autoPlay}
          onEnded={onEnded}
          preload="metadata"
          className="aspect-video w-full bg-black"
          aria-label="Pemutar video drama"
        >
          {subtitleUrl && selectedSubtitle && (
            <track
              key={`${selectedSubtitle.lang}-${subtitleUrl}`}
              kind="subtitles"
              src={subtitleUrl}
              srcLang={selectedSubtitle.lang.replace("_", "-")}
              label={langLabel(selectedSubtitle.lang, selectedSubtitle.label)}
              default
            />
          )}
        </video>
        {buffering && !playerError && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 text-white">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="text-sm font-semibold">
              {sessionRefreshing
                ? "Sesi putar kedaluwarsa — memuat ulang…"
                : preparingFile
                  ? "Menyiapkan video…"
                  : "Memuat video…"}
            </span>
            {preparingFile && !sessionRefreshing && (
              <span className="px-6 text-center text-xs text-white/75">
                Video sedang disiapkan di server — pertama kali biasanya
                kurang dari satu menit, setelah itu langsung cepat.
              </span>
            )}
          </div>
        )}
        {playerError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 px-6 text-center text-white">
            <AlertTriangle className="h-8 w-8 text-[var(--gold)]" />
            <p className="text-sm leading-relaxed">{playerError}</p>
            <button
              type="button"
              onClick={() => {
                // Coba Lagi manual mendapat anggaran refresh baru dan
                // tetap lanjut dari posisi terakhir yang tersimpan.
                refreshAttemptsRef.current = 0;
                setReloadNonce((n) => n + 1);
                onRetry?.();
              }}
              className="mt-1 inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
            >
              <RefreshCw className="h-4 w-4" />
              Coba Lagi
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
        <label className="flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]">
          <Volume2 className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden />
          <span className="sr-only">Bahasa audio</span>
          {effectiveAudioOptions.length > 0 ? (
            <select
              aria-label="Bahasa audio"
              value={audioKey}
              onChange={(e) => onAudioChange(e.target.value)}
              className="min-h-8 bg-transparent font-semibold outline-none"
            >
              {effectiveAudioOptions.map((o) => (
                <option key={o.key} value={o.key}>
                  Audio: {o.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-semibold">Audio: bawaan provider</span>
          )}
        </label>

        <label className="flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]">
          <Gauge className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden />
          <span className="sr-only">Kualitas video</span>
          {shownQualityOptions.length > 0 ? (
            <select
              aria-label="Kualitas video"
              value={qualityValue}
              onChange={(e) => onQualityChange(e.target.value)}
              disabled={
                shownQualityOptions.length === 1 &&
                shownQualityOptions[0]?.level === -2
              }
              className="min-h-8 bg-transparent font-semibold outline-none disabled:opacity-70"
            >
              {shownQualityOptions.map((o) => (
                <option key={o.key} value={o.key}>
                  Kualitas: {o.label}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-semibold">Kualitas: Otomatis</span>
          )}
        </label>

        <label className="flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]">
          <Captions className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden />
          <span className="sr-only">Bahasa subtitle</span>
          <select
            aria-label="Bahasa subtitle"
            value={subtitleLang}
            onChange={(e) => onSubtitleChange(e.target.value)}
            className="min-h-8 bg-transparent font-semibold outline-none"
          >
            <option value="off">Subtitle: Nonaktif</option>
            {subtitles.map((s) => (
              <option key={s.lang} value={s.lang}>
                Subtitle: {langLabel(s.lang, s.label)}
              </option>
            ))}
          </select>
        </label>

        {subtitleLang !== "off" && subtitleTrack.isFetching && (
          <span className="flex items-center gap-1.5 text-xs text-[var(--dim)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat subtitle…
          </span>
        )}
      </div>
      {subtitleLang !== "off" &&
        subtitleTrack.data &&
        subtitleTrack.data.status !== "ok" && (
          <p className="px-4 pt-2 text-sm font-medium text-red-400 sm:px-6">
            {subtitleTrack.data.message ??
              "Subtitle tidak bisa dimuat untuk episode ini."}
          </p>
        )}
      {subtitles.length === 0 && (
        <p className="px-4 pt-2 text-xs text-[var(--dim)]">
          Provider ini tidak menyediakan subtitle untuk episode ini.
        </p>
      )}
    </div>
  );
}

function WatchView({
  provider,
  dramaId,
  title,
  cover,
  episode,
  mode,
  memberToken,
  onBack,
  onChangeEpisode,
  onSwitchMode,
  onSubscribe,
  onOpenAlternate,
}: {
  provider: string;
  dramaId: string;
  title: string;
  cover: string | null;
  episode: number;
  // "full" = Film Utuh khusus member: bagian berikutnya menyambung
  // otomatis sampai tamat, tanpa daftar/pilihan episode.
  mode: "episode" | "full";
  memberToken: string | null;
  onBack: () => void;
  onChangeEpisode: (episode: number) => void;
  onSwitchMode: (mode: "episode" | "full") => void;
  onSubscribe: () => void;
  onOpenAlternate: (alternate: AlternateProvider) => void;
}) {
  const full = mode === "full";
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    setFinished(false);
  }, [provider, dramaId, episode, mode]);
  const play = useQuery({
    queryKey: ["play", provider, dramaId, episode, memberToken ?? "", mode],
    queryFn: () =>
      api.getPlayUrl({
        provider,
        dramaId,
        episode,
        supportsHevc: browserSupportsHevc(),
        memberToken: memberToken ?? undefined,
        // Film Utuh digerbang member di server juga, bukan hanya di UI:
        // tanpa langganan aktif server menolak sejak bagian pertama.
        fullMovie: full || undefined,
      }),
    // Selalu sesi BARU saat Play ditekan: jangan pakai hasil cache
    // (mis. dari halaman detail) — auth stream FlexTV kedaluwarsa
    // dalam hitungan menit, jadi sesi lama macet di "Memuat video…".
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const episodes = useQuery({
    queryKey: ["episodes", provider, dramaId, memberToken ?? ""],
    queryFn: () =>
      api.getEpisodes({
        provider,
        dramaId,
        page: 1,
        memberToken: memberToken ?? undefined,
      }),
  });
  const record = useMutation({
    mutationFn: () =>
      api.recordHistory({ provider, dramaId, title, cover, episode }),
  });
  const download = useEpisodeDownload();
  const recordedFor = useRef<string>("");
  const [providerLockMsg, setProviderLockMsg] = useState<string | null>(null);
  useEffect(() => {
    if (play.data?.status === "ok") {
      const key = `${provider}:${dramaId}:${episode}`;
      if (recordedFor.current !== key) {
        recordedFor.current = key;
        record.mutate();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play.data?.status, provider, dramaId, episode]);

  const eps = episodes.data;
  const total =
    eps?.totalEpisodes ??
    (eps && eps.episodes.length > 0
      ? Math.max(...eps.episodes.map((e) => e.number))
      : null);
  // Episodes the PROVIDER itself locks (iDrama 2+: its own coins, not
  // the site's subscription) render locked for everyone, and tapping
  // one shows the provider's honest explanation instead of the
  // subscription pitch.
  const providerLockedFrom = eps?.providerLockedFrom ?? null;
  const providerLockMessage = eps?.providerLockMessage ?? null;
  const epEntry = eps?.episodes.find((e) => e.number === episode);
  // Only when the provider's episode list carries an honest note
  // (RapidTV's single title video) is the entry's own title used as
  // the label — ordinary providers keep the "Episode N" label even
  // when their episodes carry chapter names.
  const titledLabel = eps?.note ? (epEntry?.title ?? null) : null;

  return (
    <div className="pb-6">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke detail drama"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text)]"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="min-w-0">
          <p className="line-clamp-1 font-bold text-[var(--text)]">{title}</p>
          <p className="text-xs text-[var(--dim)]">
            {full
              ? `Film Utuh · Bagian ${episode}${total != null ? ` dari ${total}` : ""}`
              : (titledLabel ?? `Episode ${episode}`)}{" "}
            · {providerName(provider)}
          </p>
        </div>
      </div>

      {play.isPending && (
        <div className="flex aspect-video w-full items-center justify-center bg-black text-white/70">
          <Loader2 className="h-7 w-7 animate-spin" />
          <span className="ml-2 text-sm">Menyiapkan streaming…</span>
        </div>
      )}

      {play.data?.status === "ok" && play.data.streamUrl && (
        <Player
          src={play.data.streamUrl}
          streamKind={play.data.streamKind}
          serverQualities={play.data.qualities}
          provider={provider}
          dramaId={dramaId}
          episode={episode}
          subtitles={play.data.subtitles}
          audioLanguages={play.data.audioLanguages}
          mediaSession={play.data.mediaSession}
          memberToken={memberToken}
          onRetry={() => void play.refetch()}
          fullMovie={full}
          autoPlay={full}
          onEnded={() => {
            if (!full) return;
            const nextLocked =
              providerLockedFrom != null && episode + 1 >= providerLockedFrom;
            if (!nextLocked && (total == null || episode < total)) {
              onChangeEpisode(episode + 1);
            } else {
              setFinished(true);
            }
          }}
        />
      )}

      {!full && play.data?.status === "ok" && play.data.streamUrl && (
        <div className="px-4 pt-3">
          {download.state?.episode === episode &&
          download.state.phase === "ready" &&
          download.state.fileUrl ? (
            <a
              href={download.state.fileUrl}
              download={download.state.filename}
              className="inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--accent-ink)]"
            >
              <Download className="h-4 w-4" />
              Unduh {titledLabel ?? `Episode ${episode}`}
            </a>
          ) : (
            <button
              type="button"
              disabled={
                download.state?.episode === episode &&
                download.state.phase === "preparing"
              }
              onClick={() =>
                void download.start(
                  {
                    downloadUrl: play.data?.downloadUrl ?? null,
                    downloadKind: play.data?.downloadKind ?? null,
                    streamUrl: play.data?.streamUrl ?? null,
                    mediaSession: play.data?.mediaSession ?? null,
                  },
                  title,
                  episode,
                  titledLabel ?? undefined,
                )
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 font-bold text-[var(--text)] disabled:opacity-60"
            >
              {download.state?.episode === episode &&
              download.state.phase === "preparing" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {download.state?.episode === episode &&
              download.state.phase === "preparing"
                ? "Menyiapkan unduhan…"
                : `Download ${titledLabel ?? `Episode ${episode}`}`}
            </button>
          )}
          {download.state?.episode === episode &&
            download.state.phase === "preparing" && (
              <p className="mt-2 text-sm text-[var(--dim)]">
                File sedang disiapkan di server — setelah siap, unduhan mulai
                otomatis.
              </p>
            )}
          {download.state?.episode === episode && download.state.error && (
            <p className="mt-2 text-sm font-medium text-red-400">{download.state.error}</p>
          )}
          {download.state?.episode === episode &&
            download.state.phase === "ready" && (
              <p className="mt-2 text-sm text-[var(--dim)]">
                File siap — unduhan dimulai otomatis; kalau tidak mulai, ketuk
                tombol Unduh di atas.
              </p>
            )}
        </div>
      )}

      {full && play.data?.status === "ok" && (
        <div className="mx-4 mt-4 rounded-2xl border border-[var(--gold)]/35 bg-[var(--surface)] p-4">
          <p className="flex flex-wrap items-center gap-2 font-bold text-[var(--text)]">
            <Clapperboard className="h-5 w-5 text-[var(--gold)]" />
            Film Utuh — Tanpa Episode
            <span className="rounded-full bg-[var(--gold)] px-2 py-0.5 text-[11px] font-extrabold text-black">
              KHUSUS MEMBER
            </span>
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            {finished
              ? "Tamat — kamu sudah menonton film ini dari awal sampai akhir."
              : `Sedang memutar bagian ${episode}${total != null ? ` dari ${total}` : ""}. Bagian berikutnya diputar otomatis sampai tamat, tanpa perlu memilih episode.`}
          </p>
          {total != null && total > 0 && (
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-3)]"
              role="progressbar"
              aria-label={`Progres Film Utuh: bagian ${episode} dari ${total}`}
              aria-valuenow={episode}
              aria-valuemin={1}
              aria-valuemax={total}
            >
              <div
                className="h-full rounded-full bg-[var(--gold)] transition-all duration-500"
                style={{ width: `${Math.min(100, (episode / total) * 100)}%` }}
              />
            </div>
          )}
          <div className="mt-3.5 flex flex-wrap gap-2">
            {finished && (
              <button
                type="button"
                onClick={() => onChangeEpisode(1)}
                className="inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)]"
              >
                <Play className="h-4 w-4 fill-current" /> Tonton Lagi dari Awal
              </button>
            )}
            <button
              type="button"
              onClick={() => onSwitchMode("episode")}
              className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-5 font-bold text-[var(--text)]"
            >
              Pindah ke Mode Per Episode
            </button>
          </div>
        </div>
      )}

      {play.data?.status === "locked" && (
        <div className="mx-4 mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-6 text-center">
          <Lock className="mx-auto h-9 w-9 text-[var(--gold)]" />
          <h2 className="mt-3 text-lg font-bold text-[var(--text)]">
            {full ? "Film Utuh khusus member" : "Episode khusus pelanggan"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{play.data.message}</p>
          <button
            type="button"
            onClick={onSubscribe}
            className="mt-4 inline-flex min-h-11 items-center gap-2 btn-primary rounded-xl bg-[var(--accent)] px-6 font-bold text-[var(--accent-ink)]"
          >
            <Crown className="h-4 w-4" /> Langganan Rp35.000/bulan
          </button>
        </div>
      )}

      {play.data && (play.data.status === "not_connected" || play.data.status === "api_error") && (
        <CatalogNotice
          status={play.data.status}
          message={play.data.message}
          onRetry={() => play.refetch()}
        />
      )}

      {!full && !eps?.note && (
        <div className="mt-4 flex items-center justify-between px-4">
          <button
            type="button"
            disabled={episode <= 1}
            onClick={() => onChangeEpisode(episode - 1)}
            className="min-h-11 rounded-full border border-[var(--border)] px-4 font-semibold text-[var(--text)] disabled:opacity-40"
          >
            ← Eps {episode - 1}
          </button>
          <button
            type="button"
            disabled={total != null && episode >= total}
            onClick={() => onChangeEpisode(episode + 1)}
            className="min-h-11 rounded-full border border-[var(--border)] px-4 font-semibold text-[var(--text)] disabled:opacity-40"
          >
            Eps {episode + 1} →
          </button>
        </div>
      )}

      {!full && !eps?.note && providerLockedFrom == null && (
        <div className="px-4">
          <button
            type="button"
            onClick={() =>
              eps?.subscribed ? onSwitchMode("full") : onSubscribe()
            }
            aria-label={
              eps?.subscribed
                ? "Pindah ke Film Utuh tanpa episode"
                : "Film Utuh khusus member, buka halaman langganan"
            }
            className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-[var(--gold)]/40 bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--gold)]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--gold)] text-black">
              {eps?.subscribed ? (
                <Clapperboard className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block font-bold text-[var(--text)]">
                Film Utuh — Tanpa Episode
              </span>
              <span className="block text-sm text-[var(--dim)]">
                {eps?.subscribed
                  ? "Sambung otomatis dari sini sampai tamat, tanpa pilih episode."
                  : "Khusus member aktif — sambung otomatis sampai tamat, tanpa pilih episode."}
              </span>
            </span>
            <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-[var(--dim)]" />
          </button>
        </div>
      )}

      {eps?.note && (
        <div className="mx-4 mt-6 rounded-[var(--radius)] bg-[var(--surface)] p-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">{eps.note}</p>
          {eps.alternateProvider && (
            <AlternateButton
              alternate={eps.alternateProvider}
              onOpen={onOpenAlternate}
            />
          )}
        </div>
      )}

      {!eps?.note && eps?.alternateProvider && (
        <div className="mx-4 mt-6 rounded-[var(--radius)] bg-[var(--surface)] p-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            {providerLockMessage ??
              "Judul ini belum lengkap di provider ini."}
          </p>
          <AlternateButton
            alternate={eps.alternateProvider}
            onOpen={onOpenAlternate}
          />
        </div>
      )}

      {!full && eps?.status === "ok" && !eps.note && eps.episodes.length > 0 && (
        <div className="px-4">
          <h2 className="mt-6 text-base font-bold text-[var(--text)]">Semua Episode</h2>
          <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8">
            {eps.episodes.map((ep) => {
              const pLocked =
                providerLockedFrom != null && ep.number >= providerLockedFrom;
              const locked =
                pLocked ||
                (!eps.subscribed && (ep.number > eps.freePreviewEpisodes || ep.locked));
              const current = ep.number === episode;
              return (
                <button
                  key={ep.number}
                  type="button"
                  onClick={() =>
                    pLocked
                      ? setProviderLockMsg(providerLockMessage)
                      : locked
                        ? onSubscribe()
                        : onChangeEpisode(ep.number)
                  }
                  aria-label={
                    pLocked
                      ? `Episode ${ep.number} terkunci di provider`
                      : locked
                        ? `Episode ${ep.number} terkunci, buka halaman langganan`
                        : `Putar episode ${ep.number}`
                  }
                  className={`relative flex min-h-11 items-center justify-center rounded-xl border text-sm font-bold transition-colors ${
                    current
                      ? "btn-primary border-transparent bg-[var(--accent)] text-white"
                      : locked
                        ? "border-[var(--border)] bg-[var(--surface)] text-[var(--faint)]"
                        : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--accent)]"
                  }`}
                >
                  {ep.number}
                  {locked && <Lock className="absolute right-1 top-1 h-3 w-3 text-[var(--gold)]" />}
                </button>
              );
            })}
          </div>
          {providerLockMsg && (
            <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--dim)]">
              {providerLockMsg}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

function FavoritesView({
  onOpen,
}: {
  onOpen: (item: DramaItem) => void;
}) {
  const favorites = useQuery({
    queryKey: ["favorites"],
    queryFn: () => api.listFavorites({}),
  });
  if (favorites.isPending) return <LoadingRow label="Memuat favorit…" />;
  const items: DramaItem[] = (favorites.data?.favorites ?? []).map((f) => ({
    id: f.dramaId,
    provider: f.provider,
    title: f.title,
    cover: f.cover,
    rating: f.rating,
    episodes: f.episodes,
    genre: null,
    language: null,
  }));
  return (
    <div className="px-4 pb-6 pt-4 sm:px-6">
      <h1 className="text-2xl font-extrabold text-[var(--text)] sm:text-3xl">Favorit Saya</h1>
      {items.length === 0 ? (
        <div className="py-14 text-center">
          <Bookmark className="mx-auto h-9 w-9 text-[var(--dim)]" />
          <p className="mt-3 text-sm text-[var(--dim)]">
            Belum ada drama favorit. Ketuk ikon penanda di halaman detail drama untuk menyimpan.
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <PosterGrid items={items} onOpen={onOpen} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subscription
// ---------------------------------------------------------------------------

function PendingOrderCard({
  name,
  whatsapp,
  paymentMethod,
  onOpenLogin,
}: {
  name: string;
  whatsapp: string;
  paymentMethod: string | null;
  onOpenLogin: () => void;
}) {
  return (
    <>
      <div className="mt-4 rounded-[var(--radius)] border border-[var(--gold)] bg-[var(--surface)] p-5">
        <h2 className="font-bold text-[var(--text)]">Pesanan menunggu pembayaran</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
          Atas nama {name} ({whatsapp})
          {paymentMethod ? ` · metode: ${paymentMethod}` : ""}. Bayar{" "}
          {SUBSCRIPTION_PRICE_LABEL} ke salah satu tujuan pembayaran di bawah ini, lalu
          konfirmasi ke admin lewat WhatsApp. Setelah admin menyetujui pembayaranmu, langganan
          aktif selama 30 hari — masuk (login) dengan nomor WhatsApp-mu untuk mulai menonton
          semua episode.
        </p>
        <a
          href={whatsappConfirmUrl(name, paymentMethod)}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] font-bold text-black transition-[filter] hover:brightness-105"
        >
          <MessageCircle className="h-5 w-5" /> Konfirmasi Pembayaran via WhatsApp
        </a>
        <button
          type="button"
          onClick={onOpenLogin}
          className="mt-3 min-h-11 w-full rounded-full border border-[var(--border)] font-bold text-[var(--text)]"
        >
          Sudah disetujui admin? Masuk di sini
        </button>
      </div>
      <PaymentMethods />
    </>
  );
}

function SubscribeView({
  subscription,
  onChanged,
  onOpenLogin,
  onLoggedIn,
}: {
  subscription: Subscription | undefined;
  onChanged: () => void;
  onOpenLogin: () => void;
  onLoggedIn: (token: string) => void;
}) {
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("QRIS");
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // The order this visitor just created, kept locally so the payment
  // instructions + WhatsApp confirmation show immediately even before
  // the member session below resolves.
  const [justOrdered, setJustOrdered] = useState<{
    name: string;
    whatsapp: string;
    paymentMethod: string;
  } | null>(null);

  const start = useMutation({
    mutationFn: async () => {
      const orderName = name.trim();
      const orderWhatsapp = whatsapp.trim();
      await api.startSubscription({
        name: orderName,
        whatsapp: orderWhatsapp,
        paymentMethod,
      });
      // Log the new member straight in with the number they just
      // registered, so this page (and the playback gate) follows THEIR
      // order from now on — guests never see anyone else's subscription.
      let token: string | null = null;
      try {
        const login = await api.loginMember({
          whatsapp: orderWhatsapp,
          name: orderName,
        });
        token = login.token;
      } catch {
        token = null;
      }
      return { orderName, orderWhatsapp, token };
    },
    onSuccess: ({ orderName, orderWhatsapp, token }) => {
      setActionError(null);
      setJustOrdered({ name: orderName, whatsapp: orderWhatsapp, paymentMethod });
      if (token) onLoggedIn(token);
      onChanged();
    },
    onError: () => setActionError("Gagal membuat pesanan langganan. Periksa isian lalu coba lagi."),
  });

  const state = subscription?.state ?? "none";
  // A just-created order shows the payment step even if the server-side
  // state has not caught up yet (or auto-login could not resolve).
  const showJustOrdered = justOrdered != null && state !== "active" && state !== "pending";

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-5">
      <div className="rounded-3xl border border-[var(--accent)]/35 bg-gradient-to-br from-[#1d1245] via-[var(--surface)] to-[var(--surface)] p-6">
        <span className="btn-primary flex h-12 w-12 items-center justify-center rounded-2xl text-white">
          <Crown className="h-7 w-7" />
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-[var(--text)] sm:text-3xl">Langganan Premium</h1>
        <p className="mt-1 text-4xl font-extrabold text-[var(--text)]">
          Rp35.000
          <span className="text-base font-semibold text-[var(--dim)]"> /bulan</span>
        </p>
        <ul className="mt-4 space-y-2 text-sm text-[var(--text)]">
          {[
            "Nonton semua drama dari semua provider DramaBuzz",
            "Semua episode terbuka, tanpa kunci per episode",
            "Berlaku 30 hari penuh sejak pembayaran terkonfirmasi",
          ].map((line) => (
            <li key={line} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      {state === "active" && subscription && (
        <div className="mt-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="flex items-center gap-2 font-bold text-[var(--text)]">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" /> Langganan aktif
          </p>
          <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dim)]">
            <CalendarClock className="h-4 w-4" />
            {subscription.expiresAt
              ? `Berlaku sampai ${formatDate(subscription.expiresAt)}`
              : "Sedang aktif"}
            {subscription.daysLeft != null && ` · sisa ${subscription.daysLeft} hari`}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">Atas nama {subscription.name}</p>
        </div>
      )}

      {state === "pending" && subscription && (
        <PendingOrderCard
          name={subscription.name ?? ""}
          whatsapp={subscription.whatsapp ?? ""}
          paymentMethod={subscription.paymentMethod}
          onOpenLogin={onOpenLogin}
        />
      )}

      {showJustOrdered && justOrdered && (
        <PendingOrderCard
          name={justOrdered.name}
          whatsapp={justOrdered.whatsapp}
          paymentMethod={justOrdered.paymentMethod}
          onOpenLogin={onOpenLogin}
        />
      )}

      {(state === "none" || state === "expired") && !showJustOrdered && (
        <form
          className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) {
              setFormError("Isi nama kamu dulu (minimal 2 huruf).");
              return;
            }
            if (whatsapp.trim().length < 8) {
              setFormError("Isi nomor WhatsApp yang benar supaya admin bisa menghubungimu.");
              return;
            }
            setFormError(null);
            start.mutate();
          }}
        >
          <h2 className="font-bold text-[var(--text)]">
            {state === "expired" ? "Langganan berakhir — perpanjang lagi" : "Daftar langganan"}
          </h2>
          <label htmlFor="sub-name" className="mt-4 block text-sm font-semibold text-[var(--text)]">
            Nama
          </label>
          <input
            id="sub-name"
            {...FIELDS.startSubscription.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama kamu"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          <label htmlFor="sub-wa" className="mt-3 block text-sm font-semibold text-[var(--text)]">
            Nomor WhatsApp
          </label>
          <input
            id="sub-wa"
            {...FIELDS.startSubscription.whatsapp}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="08xxxxxxxxxx"
            inputMode="tel"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          <label htmlFor="sub-method" className="mt-3 block text-sm font-semibold text-[var(--text)]">
            Metode pembayaran
          </label>
          <select
            id="sub-method"
            {...FIELDS.startSubscription.paymentMethod}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)]"
          >
            {PAYMENT_METHOD_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          {formError && <p className="mt-2 text-sm font-medium text-red-400">{formError}</p>}
          <button
            type="submit"
            disabled={start.isPending}
            className="mt-4 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
          >
            {start.isPending ? "Membuat pesanan…" : "Daftar & Lanjut Bayar"}
          </button>
          <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
            Setelah pesanan dibuat, bayar {SUBSCRIPTION_PRICE_LABEL} ke metode pembayaran pilihanmu
            di bawah ini, lalu konfirmasi lewat WhatsApp. Admin menyetujui pembayaranmu dan
            langganan aktif 30 hari sejak disetujui.
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            className="mt-3 min-h-11 w-full rounded-full border border-[var(--border)] font-bold text-[var(--text)]"
          >
            Sudah pernah daftar? Masuk di sini
          </button>
        </form>
      )}

      {(state === "none" || state === "expired") && !showJustOrdered && <PaymentMethods />}

      {actionError && <p className="mt-3 text-sm font-medium text-red-400">{actionError}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Member login
// ---------------------------------------------------------------------------

type MemberSession = ApiResponse<typeof api, "getMemberSession">;

function MemberStatusCard({
  member,
  onSubscribe,
  onLogout,
}: {
  member: MemberSession;
  onSubscribe: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-5">
      <p className="flex items-center gap-2 font-bold text-[var(--text)]">
        <CheckCircle2 className="h-5 w-5 text-emerald-400" /> Masuk sebagai {member.name}
      </p>
      <p className="mt-1 text-sm text-[var(--dim)]">WhatsApp {member.whatsapp}</p>
      {member.status === "active" && (
        <p className="mt-3 flex items-center gap-2 text-sm text-[var(--text)]">
          <CalendarClock className="h-4 w-4 text-[var(--gold)]" />
          Langganan aktif
          {member.expiresAt ? ` sampai ${formatDate(member.expiresAt)}` : ""}
          {member.daysLeft != null ? ` · sisa ${member.daysLeft} hari` : ""}. Semua episode
          terbuka untukmu.
        </p>
      )}
      {member.status === "pending" && (
        <div className="mt-3 rounded-[var(--radius)] border border-[var(--gold)] p-3">
          <p className="text-sm font-bold text-[var(--text)]">Menunggu persetujuan admin</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Pesananmu sudah tercatat. Kalau belum membayar, selesaikan pembayaran{" "}
            {SUBSCRIPTION_PRICE_LABEL} dan konfirmasi lewat WhatsApp di halaman Langganan. Episode
            di luar episode 1–2 terbuka begitu admin menyetujui pembayaranmu.
          </p>
          <button
            type="button"
            onClick={onSubscribe}
            className="mt-3 min-h-10 btn-primary rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            Ke halaman langganan
          </button>
        </div>
      )}
      {member.status === "expired" && (
        <div className="mt-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Langgananmu sudah berakhir. Perpanjang lagi {SUBSCRIPTION_PRICE_LABEL}/bulan untuk
            membuka semua episode.
          </p>
          <button
            type="button"
            onClick={onSubscribe}
            className="mt-3 min-h-10 btn-primary rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            Perpanjang langganan
          </button>
        </div>
      )}
      {member.status === "none" && (
        <div className="mt-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            Belum ada langganan untuk nomor ini.
          </p>
          <button
            type="button"
            onClick={onSubscribe}
            className="mt-3 min-h-10 btn-primary rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
          >
            Langganan {SUBSCRIPTION_PRICE_LABEL}/bulan
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={onLogout}
        className="mt-4 flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-bold text-[var(--text)]"
      >
        <LogOut className="h-4 w-4" /> Keluar
      </button>
    </div>
  );
}

function LoginView({
  member,
  onLoggedIn,
  onSubscribe,
  onLogout,
}: {
  member: MemberSession | undefined;
  onLoggedIn: (token: string) => void;
  onSubscribe: () => void;
  onLogout: () => void;
}) {
  const [whatsapp, setWhatsapp] = useState("");
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const login = useMutation({
    mutationFn: async () =>
      api.loginMember({
        whatsapp: whatsapp.trim(),
        name: name.trim() ? name.trim() : undefined,
      }),
    onSuccess: (data) => {
      if (data.status === "none" || !data.token) {
        setNotFound(true);
        return;
      }
      setNotFound(false);
      onLoggedIn(data.token);
    },
    onError: () => setFormError("Gagal masuk. Periksa koneksi lalu coba lagi."),
  });

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-5">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[var(--text)]">
        <LogIn className="h-6 w-6 text-[var(--accent-soft)]" /> Masuk Member
      </h1>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        Masuk dengan nomor WhatsApp yang kamu pakai saat berlangganan. Akses menonton mengikuti
        status langganan nomor tersebut.
      </p>

      {member?.loggedIn ? (
        <div className="mt-4">
          <MemberStatusCard member={member} onSubscribe={onSubscribe} onLogout={onLogout} />
        </div>
      ) : (
        <form
          className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (whatsapp.trim().length < 8) {
              setFormError("Isi nomor WhatsApp yang benar.");
              return;
            }
            setFormError(null);
            setNotFound(false);
            login.mutate();
          }}
        >
          <label htmlFor="login-wa" className="block text-sm font-semibold text-[var(--text)]">
            Nomor WhatsApp
          </label>
          <input
            id="login-wa"
            {...FIELDS.loginMember.whatsapp}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="08xxxxxxxxxx"
            inputMode="tel"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          <label htmlFor="login-name" className="mt-3 block text-sm font-semibold text-[var(--text)]">
            Nama <span className="font-normal text-[var(--dim)]">(sesuai nama saat berlangganan)</span>
          </label>
          <input
            id="login-name"
            {...FIELDS.loginMember.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama kamu"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          {formError && <p className="mt-2 text-sm font-medium text-red-400">{formError}</p>}
          {notFound && (
            <div className="mt-3 rounded-[var(--radius)] border border-[var(--gold)] p-3">
              <p className="text-sm leading-relaxed text-[var(--text)]">
                Belum ada langganan untuk nomor ini. Yuk langganan dulu —{" "}
                {SUBSCRIPTION_PRICE_LABEL}/1 bulan, episode 1–2 tetap gratis tanpa langganan.
              </p>
              <button
                type="button"
                onClick={onSubscribe}
                className="mt-3 min-h-10 btn-primary rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
              >
                Ke halaman langganan
              </button>
            </div>
          )}
          <button
            type="submit"
            disabled={login.isPending}
            className="mt-4 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
          >
            {login.isPending ? "Memeriksa…" : "Masuk"}
          </button>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin page (#admin only — no button anywhere in the customer UI leads
// here; the owner opens it by direct address). Token-protected: after
// entering the admin token it shows subscription approvals AND the API
// settings, which used to sit behind a gear icon in the customer header.
// ---------------------------------------------------------------------------

type AdminSubscription = ApiResponse<
  typeof api,
  "listSubscriptionsAdmin"
>["subscriptions"][number];

function AdminView({
  onChanged,
  onExit,
}: {
  onChanged: () => void;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const access = useQuery({
    queryKey: ["adminAccess"],
    queryFn: () => api.getAdminAccess({}),
  });
  const [tokenInput, setTokenInput] = useState("");
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const setup = useMutation({
    mutationFn: async () => api.setupAdminToken({ adminToken: tokenInput.trim() }),
    onSuccess: () => {
      setAdminToken(tokenInput.trim());
      setTokenInput("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["adminAccess"] });
    },
    onError: (e) =>
      setFormError(e instanceof Error ? e.message : "Gagal membuat token admin. Coba lagi."),
  });

  const list = useQuery({
    queryKey: ["adminSubscriptions", adminToken],
    queryFn: () => api.listSubscriptionsAdmin({ adminToken: adminToken ?? "" }),
    enabled: adminToken != null,
  });

  const approve = useMutation({
    mutationFn: async (id: number) =>
      api.confirmSubscriptionPaid({ id, adminToken: adminToken ?? "" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["adminSubscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["subscription"] });
      void queryClient.invalidateQueries({ queryKey: ["memberSession"] });
    },
    onError: (e) =>
      setFormError(e instanceof Error ? e.message : "Gagal menyetujui pesanan. Coba lagi."),
  });

  // Reject/delete: two-step inline confirmation per row (no window
  // confirm in the sandboxed page), so a stray tap never deletes an
  // order — and deleting an active order warns that access is revoked.
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const removeOrder = useMutation({
    mutationFn: async (order: { id: number; name: string }) => {
      await api.deleteSubscriptionAdmin({
        id: order.id,
        adminToken: adminToken ?? "",
      });
      return order;
    },
    onSuccess: (order) => {
      setConfirmDeleteId(null);
      setFormError(null);
      setNotice(`Pesanan ${order.name} sudah dihapus.`);
      void queryClient.invalidateQueries({ queryKey: ["adminSubscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["subscription"] });
      void queryClient.invalidateQueries({ queryKey: ["memberSession"] });
    },
    onError: (e) =>
      setFormError(e instanceof Error ? e.message : "Gagal menghapus pesanan. Coba lagi."),
  });

  const subs = list.data?.subscriptions ?? [];
  const pending = subs.filter((s) => s.state === "pending");
  const active = subs.filter((s) => s.state === "active");
  const expired = subs.filter((s) => s.state === "expired");

  const row = (s: AdminSubscription, showApprove: boolean) => (
    <li
      key={s.id}
      className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-[var(--text)]">{s.name}</p>
          <p className="text-sm tabular-nums text-[var(--dim)]">{s.whatsapp}</p>
        </div>
        <p className="shrink-0 font-extrabold text-[var(--text)]">
          Rp{s.priceIdr.toLocaleString("id-ID")}
        </p>
      </div>
      <dl className="mt-2 space-y-0.5 text-sm text-[var(--dim)]">
        <div className="flex gap-2">
          <dt className="shrink-0">Metode:</dt>
          <dd className="text-[var(--text)]">{s.paymentMethod ?? "—"}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0">Pesan:</dt>
          <dd>{formatDateTime(s.createdAt)}</dd>
        </div>
        {s.state === "active" && s.expiresAt && (
          <div className="flex gap-2">
            <dt className="shrink-0">Aktif sampai:</dt>
            <dd>{formatDate(s.expiresAt)}</dd>
          </div>
        )}
      </dl>
      {confirmDeleteId === s.id ? (
        <div className="mt-3 rounded-xl border border-red-400/60 bg-red-500/10 p-3">
          <p className="text-sm leading-relaxed text-[var(--text)]">
            {s.state === "pending"
              ? `Tolak & hapus pesanan ${s.name} (${s.whatsapp})?`
              : s.state === "active"
                ? `Hapus langganan aktif ${s.name} (${s.whatsapp})? Aksesnya langsung dicabut.`
                : `Hapus pesanan ${s.name} (${s.whatsapp})?`}{" "}
            Pesanan hilang permanen dan tidak bisa dikembalikan.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-label={`Ya, hapus pesanan ${s.name} ${s.whatsapp}`}
              disabled={removeOrder.isPending}
              onClick={() => removeOrder.mutate({ id: s.id, name: s.name })}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 font-bold text-white disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {removeOrder.isPending ? "Menghapus…" : "Ya, Hapus"}
            </button>
            <button
              type="button"
              aria-label={`Batal hapus pesanan ${s.name} ${s.whatsapp}`}
              disabled={removeOrder.isPending}
              onClick={() => setConfirmDeleteId(null)}
              className="min-h-11 flex-1 rounded-xl border border-[var(--border)] font-bold text-[var(--text)] disabled:opacity-50"
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <>
          {showApprove && (
            <button
              type="button"
              aria-label={`Setujui pesanan ${s.name} ${s.whatsapp}`}
              disabled={approve.isPending || removeOrder.isPending}
              onClick={() => approve.mutate(s.id)}
              className="mt-3 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
            >
              {approve.isPending ? "Menyetujui…" : "Setujui — Aktifkan 30 Hari"}
            </button>
          )}
          <button
            type="button"
            aria-label={
              s.state === "pending"
                ? `Tolak / Hapus pesanan ${s.name} ${s.whatsapp}`
                : `Hapus pesanan ${s.name} ${s.whatsapp}`
            }
            disabled={approve.isPending || removeOrder.isPending}
            onClick={() => {
              setNotice(null);
              setFormError(null);
              setConfirmDeleteId(s.id);
            }}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-red-400/60 font-bold text-red-400 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {s.state === "pending" ? "Tolak / Hapus" : "Hapus"}
          </button>
        </>
      )}
    </li>
  );

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[var(--text)]">
          <ShieldCheck className="h-6 w-6 text-[var(--accent)]" /> Halaman Admin
        </h1>
        <button
          type="button"
          onClick={onExit}
          className="flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-[var(--border)] px-3 text-xs font-bold text-[var(--text)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Beranda
        </button>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        Khusus admin: setujui atau tolak/hapus pesanan langganan pelanggan dan atur kunci API
        DramaBuzz. Persetujuan mengaktifkan langganan 30 hari untuk nomor tersebut.
      </p>

      {access.isPending ? (
        <p className="mt-4 text-sm text-[var(--dim)]">Memeriksa akses admin…</p>
      ) : adminToken == null ? (
        <form
          noValidate
          className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (access.data?.tokenSet) {
              if (!tokenInput.trim()) {
                setFormError("Isi token admin dulu.");
                return;
              }
              setFormError(null);
              setAdminToken(tokenInput.trim());
              setTokenInput("");
            } else {
              if (tokenInput.trim().length < 8) {
                setFormError("Token admin minimal 8 karakter.");
                return;
              }
              setup.mutate();
            }
          }}
        >
          <h2 className="font-bold text-[var(--text)]">
            {access.data?.tokenSet ? "Masuk dengan token admin" : "Buat token admin pertama"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            {access.data?.tokenSet
              ? "Halaman ini hanya untuk admin. Pelanggan tidak bisa menyetujui pesanannya sendiri."
              : "Token ini dipakai setiap kali membuka halaman admin dan menyetujui pesanan. Simpan baik-baik — token tidak pernah ditampilkan lagi."}
          </p>
          <label htmlFor="admin-token" className="mt-4 block text-sm font-semibold text-[var(--text)]">
            Token admin
          </label>
          <input
            id="admin-token"
            {...FIELDS.listSubscriptionsAdmin.adminToken}
            type="password"
            autoComplete="off"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Token admin"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          {formError && <p className="mt-2 text-sm font-medium text-red-400">{formError}</p>}
          <button
            type="submit"
            disabled={setup.isPending}
            className="mt-4 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
          >
            {setup.isPending
              ? "Menyimpan…"
              : access.data?.tokenSet
                ? "Masuk"
                : "Simpan Token Admin"}
          </button>
        </form>
      ) : (
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[var(--text)]">
              {pending.length} menunggu · {active.length} aktif
            </p>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-bold text-[var(--text)]"
            >
              <LogOut className="h-3.5 w-3.5" /> Kunci lagi
            </button>
          </div>
          {formError && <p className="mt-2 text-sm font-medium text-red-400">{formError}</p>}
          {notice && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
            </p>
          )}
          {list.isPending ? (
            <p className="mt-4 text-sm text-[var(--dim)]">Memuat daftar langganan…</p>
          ) : list.isError ? (
            <div className="mt-4 rounded-[var(--radius)] border border-[var(--gold)] p-4">
              <p className="text-sm text-[var(--text)]">
                Daftar tidak bisa dimuat — token mungkin salah. Kunci lagi lalu masuk dengan token
                yang benar.
              </p>
            </div>
          ) : subs.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--dim)]">Belum ada pesanan langganan.</p>
          ) : (
            <>
              <h2 className="mt-5 font-bold text-[var(--text)]">
                Menunggu Persetujuan ({pending.length})
              </h2>
              {pending.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">Tidak ada pesanan yang menunggu.</p>
              ) : (
                <ul className="mt-3 space-y-3">{pending.map((s) => row(s, true))}</ul>
              )}
              <h2 className="mt-6 font-bold text-[var(--text)]">Sudah Aktif ({active.length})</h2>
              {active.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)]">Belum ada langganan aktif.</p>
              ) : (
                <ul className="mt-3 space-y-3">{active.map((s) => row(s, false))}</ul>
              )}
              {expired.length > 0 && (
                <>
                  <h2 className="mt-6 font-bold text-[var(--text)]">
                    Berakhir ({expired.length})
                  </h2>
                  <ul className="mt-3 space-y-3">{expired.map((s) => row(s, false))}</ul>
                </>
              )}
            </>
          )}
          <ApiSettingsSection adminToken={adminToken} onChanged={onChanged} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// API settings (DramaBuzz key) — admin page only, behind the admin token.
// The server actions enforce the same token, so this is not just hidden UI.
// ---------------------------------------------------------------------------

function ApiSettingsSection({
  adminToken,
  onChanged,
}: {
  adminToken: string;
  onChanged: () => void;
}) {
  const settings = useQuery({
    queryKey: ["apiSettings", adminToken],
    queryFn: () => api.getApiSettings({ adminToken }),
  });
  const [apiKey, setApiKey] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => api.saveApiKey({ apiKey: apiKey.trim(), adminToken }),
    onSuccess: () => {
      setApiKey("");
      setSaveError(null);
      setTestResult(null);
      onChanged();
    },
    onError: () => setSaveError("Gagal menyimpan API key. Coba lagi."),
  });
  const remove = useMutation({
    mutationFn: async () => api.removeApiKey({ adminToken }),
    onSuccess: () => {
      setTestResult(null);
      onChanged();
    },
    onError: () => setSaveError("Gagal menghapus API key. Coba lagi."),
  });
  const test = useMutation({
    mutationFn: async () => api.testApiConnection({ adminToken }),
    onSuccess: (data) => {
      if (data.status === "ok") {
        setTestResult(
          data.totalProviders != null
            ? `Terhubung. ${data.onlineCount ?? 0} dari ${data.totalProviders} provider online.`
            : "Terhubung ke DramaBuzz.",
        );
      } else {
        setTestResult(data.message ?? "Koneksi gagal.");
      }
    },
    onError: () => setTestResult("Tes koneksi gagal. Coba lagi."),
  });

  return (
    <>
      <h2 className="mt-8 flex items-center gap-2 text-xl font-extrabold text-[var(--text)]">
        <KeyRound className="h-5 w-5 text-[var(--accent)]" /> Pengaturan API
      </h2>

      <section className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-5">
        <h3 className="font-bold text-[var(--text)]">Kunci API DramaBuzz</h3>
        {settings.data?.connected ? (
          <p className="mt-2 text-sm text-[var(--dim)]">
            Status: <span className="font-semibold text-[var(--text)]">terhubung</span> · Key{" "}
            {settings.data.keyPreview}
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
            Belum ada kunci API. Katalog dan streaming mengambil data langsung dari DramaBuzz,
            jadi website ini butuh kunci DramaBuzz kamu dari{" "}
            <a
              href="https://api.dramabuzz.sbs/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[var(--gold)] underline"
            >
              api.dramabuzz.sbs
            </a>
            , lalu tempel kuncinya di sini. Kunci tersimpan aman di server website ini dan tidak
            pernah ditampilkan penuh.
          </p>
        )}

        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (apiKey.trim().length < 8) {
              setKeyError("Kunci terlalu pendek. Tempel kunci lengkap dari DramaBuzz.");
              return;
            }
            setKeyError(null);
            save.mutate();
          }}
        >
          <label htmlFor="api-key" className="block text-sm font-semibold text-[var(--text)]">
            {settings.data?.connected ? "Ganti API key" : "API key"}
          </label>
          <input
            id="api-key"
            {...FIELDS.saveApiKey.apiKey}
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Tempel kunci DramaBuzz…"
            autoComplete="off"
            className="mt-1 min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[var(--text)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--accent)]"
          />
          {keyError && <p className="mt-2 text-sm font-medium text-red-400">{keyError}</p>}
          {saveError && <p className="mt-2 text-sm font-medium text-red-400">{saveError}</p>}
          <button
            type="submit"
            disabled={save.isPending}
            className="mt-3 min-h-11 btn-primary w-full rounded-xl bg-[var(--accent)] font-bold text-[var(--accent-ink)] disabled:opacity-50"
          >
            {save.isPending ? "Menyimpan…" : "Simpan API Key"}
          </button>
        </form>

        {settings.data?.connected && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={test.isPending}
              onClick={() => test.mutate()}
              className="min-h-11 flex-1 rounded-full border border-[var(--border)] font-semibold text-[var(--text)] disabled:opacity-50"
            >
              {test.isPending ? "Menghubungi…" : "Tes Koneksi"}
            </button>
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
              aria-label="Putuskan API key"
              className="flex min-h-11 w-12 items-center justify-center rounded-full border border-[var(--border)] text-[var(--accent)] disabled:opacity-50"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </div>
        )}
        {testResult && <p className="mt-3 text-sm text-[var(--dim)]">{testResult}</p>}
      </section>

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-5 text-sm leading-relaxed text-[var(--dim)]">
        <h3 className="font-bold text-[var(--text)]">Tentang sumber data</h3>
        <p className="mt-2">
          Semua drama, episode, dan URL streaming berasal dari{" "}
          <a
            href="https://api.dramabuzz.sbs/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[var(--gold)] underline"
          >
            DramaBuzz
          </a>{" "}
          yang menggabungkan 47 platform drama pendek. Semua platform itu tampil di pemilih
          provider di bagian atas website ini, dan semuanya memakai kunci yang sama. Provider
          yang servernya sedang tidak merespons akan menampilkan pesan error-nya sendiri di
          halaman provider itu. Website ini tidak menyimpan video apa pun — pemutaran memakai
          URL streaming langsung dari API.
        </p>
      </section>
    </>
  );
}

// ---------------------------------------------------------------------------
// App root
// ---------------------------------------------------------------------------

export function App() {
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("dracin-provider");
      return saved && /^[a-z0-9-]+$/.test(saved) ? saved : "dramabox";
    } catch {
      return "dramabox";
    }
  });
  // The admin page is reachable only by direct address (#admin) — there is
  // deliberately no admin/settings button anywhere in the customer UI.
  const [view, setView] = useState<View>(() =>
    window.location.hash === "#admin" ? { name: "admin" } : { name: "home" },
  );
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === "#admin") {
        setView({ name: "admin" });
      } else {
        setView((v) => (v.name === "admin" ? { name: "home" } : v));
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // The provider picker is driven by the live DramaBuzz directory: every
  // platform DramaBuzz lists is shown, maintenance ones included.
  const directory = useQuery({
    queryKey: ["providers"],
    queryFn: () => api.getProviders({}),
  });
  const providerList =
    directory.data?.status === "ok" && directory.data.providers.length > 0
      ? directory.data.providers
      : FALLBACK_PROVIDERS;
  const currentProviderEntry =
    providerList.find((p) => p.slug === provider) ?? null;

  useEffect(() => {
    for (const p of providerList) providerNames.set(p.slug, p.name);
  }, [providerList]);

  // If the saved provider disappears from the directory, fall back to the
  // first playable platform so the home feed never points at a stale slug
  // (the list is already sorted playable-first by the server).
  useEffect(() => {
    if (directory.data?.status !== "ok") return;
    if (!providerList.some((p) => p.slug === provider)) {
      const firstPlayable =
        providerList.find((p) => p.capability === "playable") ??
        providerList.find((p) => p.status === "active") ??
        providerList[0];
      if (firstPlayable) setProvider(firstPlayable.slug);
    }
  }, [directory.data, providerList, provider]);

  // Member session: the token lives in localStorage; the member's own
  // subscription status (checked live by getMemberSession) drives both
  // the subscribe page and the playback gate.
  const [memberToken, setMemberToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem("aanjutawan-member-token");
    } catch {
      return null;
    }
  });
  const member = useQuery({
    queryKey: ["memberSession", memberToken],
    queryFn: () => api.getMemberSession({ token: memberToken ?? "" }),
    enabled: memberToken != null,
  });
  // A stored token the server no longer knows is dropped so the UI falls
  // back to the logged-out state instead of retrying it forever.
  useEffect(() => {
    if (memberToken && member.data && !member.data.loggedIn) {
      setMemberToken(null);
      try {
        localStorage.removeItem("aanjutawan-member-token");
      } catch {
        // storage unavailable
      }
    }
  }, [memberToken, member.data]);

  const handleLoggedIn = (token: string) => {
    setMemberToken(token);
    try {
      localStorage.setItem("aanjutawan-member-token", token);
    } catch {
      // storage unavailable; the session lasts for this visit only
    }
    queryClient.invalidateQueries({ queryKey: ["memberSession"] });
    queryClient.invalidateQueries({ queryKey: ["subscription"] });
    queryClient.invalidateQueries({ queryKey: ["episodes"] });
    queryClient.invalidateQueries({ queryKey: ["play"] });
  };
  const handleLogout = () => {
    if (memberToken) void api.logoutMember({ token: memberToken }).catch(() => {});
    setMemberToken(null);
    try {
      localStorage.removeItem("aanjutawan-member-token");
    } catch {
      // storage unavailable
    }
    queryClient.invalidateQueries({ queryKey: ["subscription"] });
    queryClient.invalidateQueries({ queryKey: ["episodes"] });
    queryClient.invalidateQueries({ queryKey: ["play"] });
  };

  const subscription = useQuery({
    queryKey: ["subscription", memberToken ?? ""],
    queryFn: () => api.getSubscription({ memberToken: memberToken ?? undefined }),
  });
  const subscribed = subscription.data?.state === "active";

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["apiSettings"] });
    queryClient.invalidateQueries({ queryKey: ["providers"] });
    queryClient.invalidateQueries({ queryKey: ["subscription"] });
    queryClient.invalidateQueries({ queryKey: ["memberSession"] });
    queryClient.invalidateQueries({ queryKey: ["home"] });
    queryClient.invalidateQueries({ queryKey: ["highlights"] });
    queryClient.invalidateQueries({ queryKey: ["browse"] });
    queryClient.invalidateQueries({ queryKey: ["searchAll"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    queryClient.invalidateQueries({ queryKey: ["genre"] });
    queryClient.invalidateQueries({ queryKey: ["detail"] });
    queryClient.invalidateQueries({ queryKey: ["episodes"] });
    queryClient.invalidateQueries({ queryKey: ["play"] });
  };

  const changeProvider = (slug: string) => {
    setProvider(slug);
    try {
      localStorage.setItem("dracin-provider", slug);
    } catch {
      // storage unavailable; provider just won't persist
    }
    if (view.name === "detail" || view.name === "watch" || view.name === "genre") {
      setView({ name: "home" });
    }
  };

  const openDetail = (item: DramaItem) =>
    setView({ name: "detail", provider: item.provider, dramaId: item.id, fallback: item });

  // Same title complete on another provider (RapidTV/iDrama partial
  // titles): switch the header provider too, like the genre jump does.
  const openAlternate = (alternate: AlternateProvider) => {
    setProvider(alternate.provider);
    try {
      localStorage.setItem("dracin-provider", alternate.provider);
    } catch {
      // storage unavailable; provider just won't persist
    }
    setView({
      name: "detail",
      provider: alternate.provider,
      dramaId: alternate.dramaId,
      fallback: {
        id: alternate.dramaId,
        provider: alternate.provider,
        title: alternate.title,
        cover: alternate.cover,
        rating: null,
        episodes: alternate.episodes,
        genre: null,
        language: null,
      },
    });
  };

  const openWatch = (
    p: string,
    dramaId: string,
    title: string,
    cover: string | null,
    episode: number,
    mode: "episode" | "full" = "episode",
  ) => setView({ name: "watch", provider: p, dramaId, title, cover, episode, mode });

  const goHome = () => {
    // Leaving the admin page also drops #admin from the address.
    if (window.location.hash === "#admin") window.location.hash = "";
    setView({ name: "home" });
  };
  const goTab = (name: "home" | "browse" | "search" | "favorites" | "subscribe") => {
    if (name === "home") setView({ name: "home" });
    else if (name === "browse") setView({ name: "browse" });
    else if (name === "search") setView({ name: "search" });
    else if (name === "favorites") setView({ name: "favorites" });
    else setView({ name: "subscribe" });
  };
  const goSubscribe = () => setView({ name: "subscribe" });
  const goLogin = () => setView({ name: "login" });

  const navTab = (v: View["name"]): View["name"] =>
    v === "detail" || v === "watch" || v === "genre" ? "home" : v;
  const activeTab = navTab(view.name);

  // One nav definition drives the desktop sidebar, the phone pill tabs,
  // and the phone bottom bar — the reference design's three nav surfaces.
  const navItems = [
    { name: "home", label: "Beranda", icon: Home },
    { name: "browse", label: "Jelajahi", icon: LayoutGrid },
    { name: "search", label: "Cari", icon: Search },
    { name: "favorites", label: "Favorit", icon: Bookmark },
    { name: "subscribe", label: "Langganan", icon: Crown },
  ] as const;

  const logo = (
    <>
      <span className="btn-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white">
        <Play className="ml-0.5 h-4 w-4 fill-current" />
      </span>
      <span className="whitespace-nowrap text-base font-extrabold tracking-tight sm:text-lg">
        aanjutawan <span className="text-[var(--accent-soft)]">drama</span>
      </span>
    </>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] font-sans text-[var(--text)]">
      {/* Desktop sidebar (reference design). Hidden on the admin page and
          below lg, where the pill tabs + bottom bar take over. There is
          deliberately no admin/settings entry here — admin is #admin by
          direct address only. */}
      {view.name !== "admin" && (
        <aside
          className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-[var(--border)] bg-[var(--bg-2)] px-4 py-5 lg:flex"
          aria-label="Navigasi utama"
        >
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2.5 px-1 text-left"
            aria-label="Ke beranda aanjutawan drama"
          >
            {logo}
          </button>
          <nav className="mt-9 flex flex-col gap-1.5">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.name;
              return (
                <button
                  key={tab.name}
                  type="button"
                  onClick={() => goTab(tab.name)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    active
                      ? "btn-primary text-white"
                      : "text-[var(--dim)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {tab.label}
                  {tab.name === "subscribe" && subscribed && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400" aria-label="Langganan aktif" />
                  )}
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={goLogin}
            className="mt-auto flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition-colors hover:border-[var(--accent)]/60"
            aria-label={
              member.data?.loggedIn
                ? `Member: ${member.data.name ?? "masuk"}`
                : "Masuk member"
            }
          >
            {member.data?.loggedIn ? (
              <span className="btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white">
                {(member.data.name ?? "M").slice(0, 1).toUpperCase()}
              </span>
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]">
                <LogIn className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-[var(--text)]">
                {member.data?.loggedIn ? (member.data.name ?? "Member") : "Tamu"}
              </span>
              <span className="block truncate text-xs text-[var(--dim)]">
                {member.data?.loggedIn
                  ? subscribed
                    ? "Langganan aktif"
                    : "Member"
                  : "Masuk untuk menonton"}
              </span>
            </span>
          </button>
        </aside>
      )}

      <div className={view.name !== "admin" ? "lg:pl-60" : undefined}>
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 pt-safe backdrop-blur-xl">
        <div className="flex items-center gap-2 px-3 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={goHome}
            className={`flex shrink-0 items-center gap-2.5 text-[var(--text)] ${
              view.name !== "admin" ? "lg:hidden" : ""
            }`}
            aria-label="Ke beranda aanjutawan drama"
          >
            {logo}
          </button>
          {/* Desktop search bar (reference design): opens the Cari tab. */}
          {view.name !== "admin" && (
            <button
              type="button"
              onClick={() => goTab("search")}
              className="hidden min-h-10 w-full max-w-md items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-left text-sm text-[var(--faint)] transition-colors hover:border-[var(--accent)]/60 lg:flex xl:max-w-xl"
              aria-label="Cari drama"
            >
              <Search className="h-4.5 w-4.5 shrink-0" />
              Cari drama, judul, atau genre…
            </button>
          )}
          {/* Customer header controls (provider, search, member login).
              Hidden on the admin page; there is no settings/admin button
              here at all — admin is #admin by direct address only. */}
          {view.name !== "admin" && (
            <>
          <label className="sr-only" htmlFor="provider-select">
            Provider drama
          </label>
          <select
            id="provider-select"
            value={provider}
            onChange={(e) => changeProvider(e.target.value)}
            className="ml-auto min-h-10 w-full min-w-0 max-w-[132px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] sm:max-w-[180px] lg:max-w-[220px]"
          >
            {PROVIDER_GROUPS.map((group) => {
              const members = providerList.filter(
                (p) => p.capability === group.capability,
              );
              if (members.length === 0) return null;
              return (
                <optgroup key={group.capability} label={group.label}>
                  {members.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name}
                      {providerTotalSuffix(p)}
                      {group.suffix}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          <button
            type="button"
            onClick={goLogin}
            aria-label={
              member.data?.loggedIn
                ? `Member: ${member.data.name ?? "masuk"}`
                : "Masuk member"
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text)] transition-colors hover:bg-[var(--surface)]"
          >
            {member.data?.loggedIn ? (
              <span className="btn-primary flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold text-white">
                {(member.data.name ?? "M").slice(0, 1).toUpperCase()}
              </span>
            ) : (
              <LogIn className="h-5 w-5" />
            )}
          </button>
            </>
          )}
        </div>
        {/* Phone pill tabs (reference design), above the bottom bar. */}
        {view.name !== "admin" && (
          <nav
            className="rail-scroll flex gap-2 overflow-x-auto px-3 pb-2.5 sm:px-6 lg:hidden"
            aria-label="Menu utama"
          >
            {navItems.map((tab) => {
              const active = activeTab === tab.name;
              return (
                <button
                  key={tab.name}
                  type="button"
                  onClick={() => goTab(tab.name)}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "btn-primary text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        )}
        {subscription.data?.state === "pending" &&
          view.name !== "subscribe" &&
          view.name !== "admin" && (
          <button
            type="button"
            onClick={goSubscribe}
            className="block w-full bg-[var(--gold)] px-4 py-2 text-center text-sm font-bold text-black"
          >
            Langgananmu belum aktif — ketuk untuk membayar & konfirmasi
          </button>
        )}
      </header>

      <main className="pb-24 lg:pb-10">
        {view.name === "home" && (
          <HomeView
            provider={provider}
            subscribed={subscribed}
            onOpen={openDetail}
            onWatch={openWatch}
            onOpenGenre={(genre) => setView({ name: "genre", genre })}
            onSubscribe={goSubscribe}
            onBrowse={() => setView({ name: "browse" })}
          />
        )}
        {view.name === "browse" && (
          <BrowseView
            key={provider}
            provider={provider}
            knownTotal={currentProviderEntry?.totalCount ?? null}
            knownTotalApprox={currentProviderEntry?.totalApprox ?? false}
            onOpen={openDetail}
            onOpenGenre={(genre) => setView({ name: "genre", genre })}
          />
        )}
        {view.name === "search" && (
          <SearchView
            provider={provider}
            onOpen={openDetail}
            onOpenGenre={(genre) => setView({ name: "genre", genre })}
          />
        )}
        {view.name === "genre" && (
          <GenreView
            key={`${provider}-${view.genre}`}
            provider={provider}
            genre={view.genre}
            onOpen={openDetail}
            onBack={goHome}
          />
        )}
        {view.name === "favorites" && <FavoritesView onOpen={openDetail} />}
        {view.name === "subscribe" && (
          <SubscribeView
            subscription={subscription.data}
            onChanged={() => queryClient.invalidateQueries({ queryKey: ["subscription"] })}
            onOpenLogin={goLogin}
            onLoggedIn={handleLoggedIn}
          />
        )}
        {view.name === "login" && (
          <LoginView
            member={member.data}
            onLoggedIn={handleLoggedIn}
            onSubscribe={goSubscribe}
            onLogout={handleLogout}
          />
        )}
        {view.name === "admin" && (
          <AdminView onChanged={refreshAll} onExit={goHome} />
        )}
        {view.name === "detail" && (
          <DetailView
            provider={view.provider}
            dramaId={view.dramaId}
            fallback={view.fallback}
            memberToken={memberToken}
            memberSubscribed={subscribed}
            onBack={goHome}
            onWatch={(episode, mode) =>
              openWatch(
                view.provider,
                view.dramaId,
                view.fallback?.title ?? "Drama",
                view.fallback?.cover ?? null,
                episode,
                mode ?? "episode",
              )
            }
            onSubscribe={goSubscribe}
            onOpenGenre={(genre) => {
              // The drama may belong to another provider than the one
              // selected in the header — the genre page must filter
              // THIS drama's provider, so switch first.
              setProvider(view.provider);
              try {
                localStorage.setItem("dracin-provider", view.provider);
              } catch {
                // storage unavailable; provider just won't persist
              }
              setView({ name: "genre", genre });
            }}
            onOpenAlternate={openAlternate}
          />
        )}
        {view.name === "watch" && (
          <WatchView
            provider={view.provider}
            dramaId={view.dramaId}
            title={view.title}
            cover={view.cover}
            episode={view.episode}
            mode={view.mode ?? "episode"}
            memberToken={memberToken}
            onBack={() =>
              setView({
                name: "detail",
                provider: view.provider,
                dramaId: view.dramaId,
                fallback: {
                  id: view.dramaId,
                  provider: view.provider,
                  title: view.title,
                  cover: view.cover,
                  rating: null,
                  episodes: null,
                  genre: null,
                  language: null,
                },
              })
            }
            onChangeEpisode={(episode) =>
              setView({ ...view, episode })
            }
            onSwitchMode={(mode) => setView({ ...view, mode })}
            onSubscribe={goSubscribe}
            onOpenAlternate={openAlternate}
          />
        )}
      </main>
      </div>

      {view.name !== "admin" && (
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--bg-2)]/95 pb-safe backdrop-blur-xl lg:hidden"
        aria-label="Navigasi bawah"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 px-1">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.name;
            return (
              <button
                key={tab.name}
                type="button"
                onClick={() => goTab(tab.name)}
                aria-label={tab.label}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? "text-[var(--accent-soft)]" : "text-[var(--faint)]"
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-full px-3.5 py-1 ${
                    active ? "bg-[var(--accent)]/20" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                {tab.label}
                {tab.name === "subscribe" && subscribed && (
                  <span className="sr-only">(aktif)</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
      )}
    </div>
  );
}
