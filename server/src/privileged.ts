// Privileged host-side media preparation for aanjutawan drama.
//
// Some providers (Melolo is the confirmed case) serve direct MP4 files
// that a phone browser cannot play even though the file itself downloads
// fine:
//   1. The samples are CENC-encrypted (stsd entry `encv`/`enca`, scheme
//      "cenc", per-sample IVs in a `senc` box). Melolo's play endpoint
//      hands the AES-128 content key out next to each quality URL
//      (qualityList[].key), and Melolo's official sample player decrypts
//      the samples client-side with exactly the algorithm ported below:
//      AES-128-CTR per sample, counter = the sample's 8-byte IV followed
//      by 8 zero bytes, then the DRM boxes are renamed away
//      (encv→hvc1, enca→mp4a, sinf/schm/schi/senc/saio/saiz/tenc/frma→free).
//   2. The video track is HEVC (H.265), which Chrome/WebView on Android
//      cannot decode at all (DramaBox's H.264 files play on the same
//      phone). HEVC video is transcoded to H.264 with ffmpeg
//      (libx264, resolution and frame rate kept, AAC audio kept).
//
// This runs host-side because it needs node:crypto, temp files, and the
// ffmpeg/ffprobe CLIs. The daemon's privileged channel caps each call's
// payload at ~4 MiB, so a whole episode can never cross in one call:
// the action uploads the file to a job directory in small chunks
// (mediaJobStart / mediaJobAppend), the host decrypts + transcodes it
// in place (mediaJobProcessStart — decryption inline, the ffmpeg
// transcode detached so no single action request has to outlive it),
// and the action downloads the result in
// chunks (mediaJobRead) into the artifact's own blob storage. The
// viewer's browser still only ever talks to this site's origin.
//
// The same job directory doubles as the assembly buffer for HLS
// episode downloads: the action appends the stream's segments in
// playlist order across several bounded calls (one call can never hold
// a whole episode's fetches inside the daemon's 30 s budget), then
// mediaJobFinalizeCopy marks the appended bytes as the job output —
// no processing, the concatenation IS the downloadable .ts file.
//
// A third use (mediaJobPlaylistStart): iDrama's episode-1 renditions
// are HEVC — sometimes at every definition — so a browser without
// HEVC decode cannot play them through the HLS proxy at all. For
// those viewers the host's ffmpeg ingests the signed playlist URL
// directly (fetching segments and the AES-128 key itself), and
// transcodes to the same H.264 MP4 output as the file pipeline.

import { spawn } from "node:child_process";
import { createDecipheriv, randomUUID } from "node:crypto";
import {
appendFile,
copyFile,
mkdir,
readFile,
readdir,
rm,
stat,
writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";

export const Privileged = definePrivilegedContracts({
  mediaJobStart: {
    request: z.object({}),
    response: z.object({ jobId: z.string() }),
    timeoutMs: 60000,
  },
  mediaJobAppend: {
    request: z.object({ jobId: z.string().regex(/^[a-f0-9-]{36}$/), chunkBase64: z.string() }),
    response: z.object({ received: z.number() }),
    timeoutMs: 60000,
  },
  mediaJobProcessStart: {
    request: z.object({
      jobId: z.string().regex(/^[a-f0-9-]{36}$/),
      // AES-128 content key (32 hex chars) when the provider's play
      // response supplied one for this file; null for plain files,
      // where only the HEVC→H.264 transcode can apply.
      keyHex: z.string().nullable(),
      expectedBytes: z.number().int().min(1),
    }),
    response: z.object({
      // "done" when no transcode was needed (output.bin is final);
      // "running" when ffmpeg was started detached — poll
      // mediaJobStatus for completion. The transcode deliberately does
      // NOT block this call: the daemon kills any action request at a
      // 30 s wall-clock budget, so a blocking transcode inside one
      // request can never finish for longer episodes.
      state: z.enum(["done", "running"]),
      videoCodec: z.string(),
      decrypted: z.boolean(),
      transcoded: z.boolean(),
      outputBytes: z.number(),
    }),
    timeoutMs: 60000,
  },
  mediaJobPlaylistStart: {
    request: z.object({
      jobId: z.string().regex(/^[a-f0-9-]{36}$/),
      // A signed provider HLS playlist URL (iDrama episode 1). The
      // host's ffmpeg consumes the playlist itself — segments and
      // the AES-128 key are fetched by ffmpeg from the provider —
      // decrypts, and transcodes HEVC to H.264, because the viewer's
      // browser reported it cannot decode HEVC. Runs detached like
      // mediaJobProcessStart's transcode: poll mediaJobStatus.
      playlistUrl: z.string().min(1).max(3000),
    }),
    response: z.object({
      state: z.literal("running"),
    }),
    timeoutMs: 60000,
  },
  mediaJobFinalizeCopy: {
    // Marks an appended job file as final WITHOUT any processing: the
    // uploaded bytes ARE the output (used by the HLS download assembly,
    // which appends playlist segments in playlist order across several
    // bounded action calls). Copies input.bin → output.bin and writes
    // status.json "done", so mediaJobRead serves the file exactly like
    // a processed job's output.
    request: z.object({ jobId: z.string().regex(/^[a-f0-9-]{36}$/) }),
    response: z.object({ outputBytes: z.number() }),
    timeoutMs: 60000,
  },
  mediaJobStatus: {
    request: z.object({
      jobId: z.string().regex(/^[a-f0-9-]{36}$/),
    }),
    response: z.object({
      state: z.enum(["done", "running", "error", "missing"]),
      outputBytes: z.number(),
      message: z.string().nullable(),
    }),
    timeoutMs: 60000,
  },
  mediaJobRead: {
    request: z.object({
      jobId: z.string().regex(/^[a-f0-9-]{36}$/),
      offset: z.number().int().min(0),
      length: z.number().int().min(1).max(3 * 1024 * 1024),
    }),
    response: z.object({ chunkBase64: z.string(), eof: z.boolean() }),
    timeoutMs: 60000,
  },
  mediaJobFinish: {
    request: z.object({ jobId: z.string().regex(/^[a-f0-9-]{36}$/) }),
    response: z.object({ ok: z.literal(true) }),
    timeoutMs: 60000,
  },
});

const JOBS_ROOT = join(tmpdir(), "aanjutawan-media-jobs");
const JOB_TTL_MS = 60 * 60 * 1000;

function jobDir(jobId: string): string {
  return join(JOBS_ROOT, jobId);
}

// Best-effort sweep of abandoned job directories (a crashed prepare
// leaves one behind); never fails the call that triggered it.
async function sweepStaleJobs(): Promise<void> {
  try {
    const names = await readdir(JOBS_ROOT);
    const now = Date.now();
    for (const name of names) {
      try {
        const s = await stat(join(JOBS_ROOT, name));
        if (now - s.mtimeMs > JOB_TTL_MS) {
          await rm(join(JOBS_ROOT, name), { recursive: true, force: true });
        }
      } catch {
        // another call is using it — leave it alone
      }
    }
  } catch {
    // jobs root does not exist yet
  }
}

// ---------------------------------------------------------------------------
// CENC decryption (port of Melolo's official sample-player algorithm)
// ---------------------------------------------------------------------------

type Box = { offset: number; size: number; tag: string; bodyOff: number };

function readU32(buf: Uint8Array, off: number): number {
  return (
    ((buf[off] ?? 0) << 24) |
    ((buf[off + 1] ?? 0) << 16) |
    ((buf[off + 2] ?? 0) << 8) |
    (buf[off + 3] ?? 0)
  ) >>> 0;
}

function readU64(buf: Uint8Array, off: number): number {
  return readU32(buf, off) * 0x100000000 + readU32(buf, off + 4);
}

function readTag(buf: Uint8Array, off: number): string {
  return String.fromCharCode(
    buf[off] ?? 0,
    buf[off + 1] ?? 0,
    buf[off + 2] ?? 0,
    buf[off + 3] ?? 0,
  );
}

function writeTag(buf: Uint8Array, off: number, tag: string): void {
  for (let i = 0; i < 4; i++) buf[off + i] = tag.charCodeAt(i);
}

function iterBoxes(buf: Uint8Array, start: number, end: number): Box[] {
  const boxes: Box[] = [];
  let off = start;
  while (off + 8 <= end) {
    let size = readU32(buf, off);
    let header = 8;
    if (size === 1) {
      size = readU64(buf, off + 8);
      header = 16;
    } else if (size === 0) {
      size = end - off;
    }
    if (size < header || off + size > end) break;
    boxes.push({ offset: off, size, tag: readTag(buf, off + 4), bodyOff: off + header });
    off += size;
  }
  return boxes;
}

function findBox(
  buf: Uint8Array,
  start: number,
  end: number,
  tag: string,
): Box | null {
  for (const b of iterBoxes(buf, start, end)) if (b.tag === tag) return b;
  return null;
}

function walkPath(
  buf: Uint8Array,
  start: number,
  end: number,
  ...tags: string[]
): Box | null {
  let s = start;
  let e = end;
  let found: Box | null = null;
  for (const tag of tags) {
    found = findBox(buf, s, e, tag);
    if (!found) return null;
    s = found.bodyOff;
    e = found.offset + found.size;
  }
  return found;
}

type SampleTable = {
  sampleOffs: number[];
  sizes: number[];
  ivs: Uint8Array[];
};

function parseSampleTable(
  buf: Uint8Array,
  stblStart: number,
  stblEnd: number,
): SampleTable | null {
  const find = (tag: string) => findBox(buf, stblStart, stblEnd, tag);
  const stsz = find("stsz");
  const stsc = find("stsc");
  const stco = find("stco");
  const co64 = find("co64");
  const senc = find("senc");
  if (!stsz || !stsc || (!stco && !co64)) return null;

  const defaultSz = readU32(buf, stsz.bodyOff + 4);
  const n = readU32(buf, stsz.bodyOff + 8);
  const sizes = new Array<number>(n);
  if (defaultSz === 0) {
    for (let i = 0; i < n; i++) sizes[i] = readU32(buf, stsz.bodyOff + 12 + i * 4);
  } else {
    sizes.fill(defaultSz);
  }

  let chunkOffs: number[];
  if (stco) {
    const cnt = readU32(buf, stco.bodyOff + 4);
    chunkOffs = new Array<number>(cnt);
    for (let i = 0; i < cnt; i++) chunkOffs[i] = readU32(buf, stco.bodyOff + 8 + i * 4);
  } else if (co64) {
    const cnt = readU32(buf, co64.bodyOff + 4);
    chunkOffs = new Array<number>(cnt);
    for (let i = 0; i < cnt; i++) chunkOffs[i] = readU64(buf, co64.bodyOff + 8 + i * 8);
  } else {
    return null;
  }

  const ne = readU32(buf, stsc.bodyOff + 4);
  const entries: { firstChunk: number; spc: number }[] = [];
  for (let i = 0; i < ne; i++) {
    entries.push({
      firstChunk: readU32(buf, stsc.bodyOff + 8 + i * 12),
      spc: readU32(buf, stsc.bodyOff + 12 + i * 12),
    });
  }

  const sampleOffs: number[] = [];
  let si = 0;
  for (let ci = 0; ci < chunkOffs.length && si < n; ci++) {
    let spc = 1;
    for (const e of entries) {
      if (ci + 1 >= e.firstChunk) spc = e.spc;
      else break;
    }
    let cur = chunkOffs[ci] ?? 0;
    for (let k = 0; k < spc && si < n; k++) {
      sampleOffs.push(cur);
      cur += sizes[si] ?? 0;
      si++;
    }
  }

  const ivs: Uint8Array[] = [];
  if (senc) {
    const flags =
      ((buf[senc.bodyOff + 1] ?? 0) << 16) |
      ((buf[senc.bodyOff + 2] ?? 0) << 8) |
      (buf[senc.bodyOff + 3] ?? 0);
    const cnt = readU32(buf, senc.bodyOff + 4);
    let off = senc.bodyOff + 8;
    for (let i = 0; i < cnt; i++) {
      ivs.push(buf.subarray(off, off + 8));
      off += 8;
      if (flags & 0x02) {
        // Subsample table follows the IV: uint16 count, then count × 6 bytes.
        const subCount = ((buf[off] ?? 0) << 8) | (buf[off + 1] ?? 0);
        off += 2 + subCount * 6;
      }
    }
  }
  return { sampleOffs, sizes, ivs };
}

function parseEncryptedTracks(buf: Uint8Array, moov: Box): SampleTable[] {
  const tracks: SampleTable[] = [];
  for (const trak of iterBoxes(buf, moov.bodyOff, moov.offset + moov.size)) {
    if (trak.tag !== "trak") continue;
    const mdia = walkPath(buf, trak.bodyOff, trak.offset + trak.size, "mdia");
    if (!mdia) continue;
    const hdlr = walkPath(buf, mdia.bodyOff, mdia.offset + mdia.size, "hdlr");
    if (!hdlr) continue;
    const handler = readTag(buf, hdlr.offset + 16);
    if (handler !== "vide" && handler !== "soun") continue;
    const stbl = walkPath(buf, mdia.bodyOff, mdia.offset + mdia.size, "minf", "stbl");
    if (!stbl) continue;
    const track = parseSampleTable(buf, stbl.bodyOff, stbl.offset + stbl.size);
    if (track && track.ivs.length > 0) tracks.push(track);
  }
  return tracks;
}

const DRM_TAG_RENAMES: Record<string, string> = {
  encv: "hvc1",
  enca: "mp4a",
  sinf: "free",
  schm: "free",
  schi: "free",
  senc: "free",
  saio: "free",
  saiz: "free",
  tenc: "free",
  frma: "free",
  pssh: "free",
};

function neutralizeDrmBoxes(buf: Uint8Array, moov: Box): void {
  const moovStart = moov.offset;
  const moovEnd = moov.offset + moov.size;
  for (let i = moovStart + 4; i + 4 <= moovEnd; i++) {
    const tag = readTag(buf, i);
    const replacement = DRM_TAG_RENAMES[tag];
    if (replacement) {
      const sz = readU32(buf, i - 4);
      if (sz >= 8 && sz <= moovEnd - i + 4) writeTag(buf, i, replacement);
    }
  }
  let off = 0;
  while (off + 8 <= buf.length) {
    const sz = readU32(buf, off);
    if (sz < 8 || off + sz > buf.length) break;
    if (readTag(buf, off + 4) === "pssh") writeTag(buf, off + 4, "free");
    off += sz;
  }
}

// Decrypts every CENC-encrypted sample in place and strips the DRM boxes,
// turning the file into a plain MP4. Returns false when the file carries
// no encrypted tracks (nothing to do).
function decryptCencMp4(buf: Uint8Array, key: Buffer): boolean {
  const moov = walkPath(buf, 0, buf.length, "moov");
  if (!moov) return false;
  const tracks = parseEncryptedTracks(buf, moov);
  if (tracks.length === 0) return false;
  for (const track of tracks) {
    const cnt = Math.min(track.sampleOffs.length, track.ivs.length);
    for (let i = 0; i < cnt; i++) {
      const iv = track.ivs[i];
      const off = track.sampleOffs[i];
      const sz = track.sizes[i];
      if (iv === undefined || off === undefined || sz === undefined) continue;
      // CENC AES-CTR: the counter block is the 8-byte IV followed by 8
      // zero bytes; only the low half ever increments for these sample
      // sizes, so node:crypto's 128-bit CTR matches the CENC counter.
      const counter = Buffer.alloc(16);
      counter.set(iv.subarray(0, 8), 0);
      const decipher = createDecipheriv("aes-128-ctr", key, counter);
      const sample = Buffer.from(buf.subarray(off, off + sz));
      const plain = Buffer.concat([decipher.update(sample), decipher.final()]);
      buf.set(plain, off);
    }
  }
  neutralizeDrmBoxes(buf, moov);
  return true;
}

// ---------------------------------------------------------------------------
// ffmpeg helpers
// ---------------------------------------------------------------------------

function runCli(
  cmd: string,
  args: string[],
  timeoutMs: number,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${cmd} melewati batas waktu ${Math.round(timeoutMs / 1000)} detik.`));
    }, timeoutMs);
    child.stdout.on("data", (d: Buffer) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-4000);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

async function probeCodecs(
  filePath: string,
): Promise<{ video: string | null; audio: string | null }> {
  const res = await runCli(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "stream=codec_type,codec_name",
      "-of", "json",
      filePath,
    ],
    60000,
  );
  if (res.code !== 0) return { video: null, audio: null };
  try {
    const parsed = JSON.parse(res.stdout) as {
      streams?: { codec_type?: string; codec_name?: string }[];
    };
    let video: string | null = null;
    let audio: string | null = null;
    for (const s of parsed.streams ?? []) {
      if (s.codec_type === "video" && video === null) video = s.codec_name ?? null;
      if (s.codec_type === "audio" && audio === null) audio = s.codec_name ?? null;
    }
    return { video, audio };
  } catch {
    return { video: null, audio: null };
  }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export const handlers = definePrivilegedHandlers(Privileged, {
  mediaJobStart: async () => {
    await sweepStaleJobs();
    const jobId = randomUUID();
    await mkdir(jobDir(jobId), { recursive: true });
    return { jobId };
  },

  mediaJobAppend: async (args) => {
    const file = join(jobDir(args.jobId), "input.bin");
    await appendFile(file, Buffer.from(args.chunkBase64, "base64"));
    const s = await stat(file);
    return { received: s.size };
  },

  mediaJobProcessStart: async (args) => {
    const dir = jobDir(args.jobId);
    const inputPath = join(dir, "input.bin");
    const s = await stat(inputPath).catch(() => null);
    if (!s) throw new Error("Tugas media tidak ditemukan di server.");
    if (s.size !== args.expectedBytes) {
      throw new Error(
        `Ukuran berkas tidak lengkap (${s.size} dari ${args.expectedBytes} byte).`,
      );
    }
    let bytes: Uint8Array = new Uint8Array(await readFile(inputPath));
    let decrypted = false;
    if (args.keyHex) {
      if (!/^[0-9a-fA-F]{32}$/.test(args.keyHex)) {
        throw new Error("Kunci konten dari provider tidak valid.");
      }
      const key = Buffer.from(args.keyHex, "hex");
      bytes = new Uint8Array(Buffer.from(bytes));
      decrypted = decryptCencMp4(bytes, key);
      if (!decrypted) {
        throw new Error(
          "Berkas ini tidak membawa trek terenkripsi yang bisa dibuka dengan kunci dari provider.",
        );
      }
    }

    const inPath = join(dir, "in.mp4");
    await writeFile(inPath, bytes);
    const before = await probeCodecs(inPath);
    const videoCodec = before.video ?? "unknown";
    const outputPath = join(dir, "output.bin");
    const statusPath = join(dir, "status.json");
    if (videoCodec !== "hevc") {
      await writeFile(outputPath, bytes);
      await writeFile(
        statusPath,
        JSON.stringify({ state: "done", outputBytes: bytes.byteLength }),
      );
      return {
        state: "done" as const,
        videoCodec,
        decrypted,
        transcoded: false,
        outputBytes: bytes.byteLength,
      };
    }
    // HEVC: transcode the video to H.264, keeping the resolution and
    // frame rate. Both tracks are re-based to start at timestamp 0
    // (setpts/asetpts): provider files often carry a small start offset
    // on the video track, which a plain transcode turns into a leading
    // "empty edit" (elst media_time -1) that some browser demuxers
    // reject outright — the file then fails to load even though ffmpeg
    // decodes it fine. The audio is always re-encoded to AAC alongside,
    // so both tracks share the same clean zero-based timeline. The
    // executor is CPU-capped, so the thread pool is capped; x264 runs
    // at its fastest preset (CRF 28 still keeps 720p perfectly
    // watchable, and the result is roughly a quarter of the old CRF 24
    // size, which also loads much faster on a phone connection).
    //
    // ffmpeg runs DETACHED and this call returns immediately: the
    // daemon kills any action request at a 30 s wall-clock budget, and
    // a transcode awaited inside one request dies with it before the
    // result can be stored (the phone then loops on "Memuat video…"
    // forever). The completion bookkeeping is done by the shell
    // wrapper itself — NOT by a listener in this process: the
    // privileged handler process may be recycled as soon as this call
    // returns (observed live: ffmpeg finished, but a close-listener
    // never ran and status.json stayed "running" forever). The
    // wrapper copies the result to output.bin and writes status.json
    // when ffmpeg exits, so mediaJobStatus only ever reads files.
    // All paths are server-generated (tmpdir + UUID + fixed names)
    // and every ffmpeg argument is a fixed literal, so the command
    // string carries no user-controlled data.
    const outPath = join(dir, "out.mp4");
    const logPath = join(dir, "ffmpeg.log");
    await writeFile(statusPath, JSON.stringify({ state: "running", outputBytes: 0 }));
    const ffArgs = [
      "-v", "error",
      "-y",
      "-threads", "2",
      "-i", inPath,
      "-map", "0:v:0",
      "-map", "0:a:0?",
      "-vf", "setpts=PTS-STARTPTS",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "28",
      "-pix_fmt", "yuv420p",
      "-af", "asetpts=PTS-STARTPTS",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      outPath,
    ];
    const script =
      `ffmpeg ${ffArgs.join(" ")} > ${logPath} 2>&1; code=$?; ` +
      `if [ $code -eq 0 ]; then cp ${outPath} ${outputPath} && ` +
      `printf '{"state":"done","outputBytes":%s}' "$(stat -c%s ${outputPath})" > ${statusPath}; ` +
      `else printf '{"state":"error","message":"ffmpeg gagal mengubah video ke H.264 (kode %s)."}' "$code" > ${statusPath}; fi`;
    const child = spawn("sh", ["-c", script], {
      detached: true,
      stdio: "ignore",
    });
    child.on("error", (e) => {
      void writeFile(
        statusPath,
        JSON.stringify({
          state: "error",
          message: `ffmpeg tidak bisa dijalankan di server. ${e.message}`,
        }),
      ).catch(() => undefined);
    });
    child.unref();
    return {
      state: "running" as const,
      videoCodec,
      decrypted,
      transcoded: true,
      outputBytes: 0,
    };
  },

  mediaJobPlaylistStart: async (args) => {
    const dir = jobDir(args.jobId);
    const s = await stat(dir).catch(() => null);
    if (!s) throw new Error("Tugas media tidak ditemukan di server.");
    // The playlist URL is provider-supplied data: it is written to a
    // file and read back by the shell wrapper into a quoted variable,
    // so it never becomes part of the command string itself. Every
    // interpolated path below is server-generated (tmpdir + UUID +
    // fixed names) and every ffmpeg argument is a fixed literal —
    // the same construction mediaJobProcessStart uses.
    const urlPath = join(dir, "playlist.url");
    await writeFile(urlPath, args.playlistUrl);
    const outPath = join(dir, "out.mp4");
    const outputPath = join(dir, "output.bin");
    const logPath = join(dir, "ffmpeg.log");
    const statusPath = join(dir, "status.json");
    await writeFile(
      statusPath,
      JSON.stringify({ state: "running", outputBytes: 0 }),
    );
    const ffArgs = [
      "-v", "error",
      "-y",
      "-threads", "2",
      "-protocol_whitelist", "file,http,https,tcp,tls,crypto,httpproxy",
      "-i", '"$URL"',
      "-map", "0:v:0",
      "-map", "0:a:0?",
      "-vf", "setpts=PTS-STARTPTS",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "28",
      "-pix_fmt", "yuv420p",
      "-af", "asetpts=PTS-STARTPTS",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      outPath,
    ];
    const script =
      `URL=$(cat ${urlPath}); ` +
      `ffmpeg ${ffArgs.join(" ")} > ${logPath} 2>&1; code=$?; ` +
      `if [ $code -eq 0 ]; then cp ${outPath} ${outputPath} && ` +
      `printf '{"state":"done","outputBytes":%s}' "$(stat -c%s ${outputPath})" > ${statusPath}; ` +
      `else printf '{"state":"error","message":"ffmpeg gagal menyiapkan video dari provider (kode %s)."}' "$code" > ${statusPath}; fi`;
    const child = spawn("sh", ["-c", script], {
      detached: true,
      stdio: "ignore",
    });
    child.on("error", (e) => {
      void writeFile(
        statusPath,
        JSON.stringify({
          state: "error",
          message: `ffmpeg tidak bisa dijalankan di server. ${e.message}`,
        }),
      ).catch(() => undefined);
    });
    child.unref();
    return { state: "running" as const };
  },

  mediaJobFinalizeCopy: async (args) => {
    const dir = jobDir(args.jobId);
    const inputPath = join(dir, "input.bin");
    const s = await stat(inputPath).catch(() => null);
    if (!s) throw new Error("Tugas media tidak ditemukan di server.");
    const outputPath = join(dir, "output.bin");
    await copyFile(inputPath, outputPath);
    await writeFile(
      join(dir, "status.json"),
      JSON.stringify({ state: "done", outputBytes: s.size }),
    );
    return { outputBytes: s.size };
  },

  mediaJobStatus: async (args) => {
    const statusPath = join(jobDir(args.jobId), "status.json");
    try {
      const raw = await readFile(statusPath, "utf8");
      const parsed = JSON.parse(raw) as {
        state?: string;
        outputBytes?: number;
        message?: string;
      };
      if (parsed.state === "done") {
        return {
          state: "done" as const,
          outputBytes: parsed.outputBytes ?? 0,
          message: null,
        };
      }
      if (parsed.state === "error") {
        return {
          state: "error" as const,
          outputBytes: 0,
          message: parsed.message ?? "Proses media gagal di server.",
        };
      }
      return { state: "running" as const, outputBytes: 0, message: null };
    } catch {
      return { state: "missing" as const, outputBytes: 0, message: null };
    }
  },

  mediaJobRead: async (args) => {
    const file = join(jobDir(args.jobId), "output.bin");
    const data = await readFile(file);
    const slice = data.subarray(args.offset, args.offset + args.length);
    return {
      chunkBase64: slice.toString("base64"),
      eof: args.offset + slice.byteLength >= data.byteLength,
    };
  },

  mediaJobFinish: async (args) => {
    await rm(jobDir(args.jobId), { recursive: true, force: true });
    return { ok: true as const };
  },
});
