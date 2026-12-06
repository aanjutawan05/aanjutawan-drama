# aanjutawan drama

Website streaming drama pendek (drama Cina / short drama) berbahasa Indonesia.
Live: [drama.aanjutawan.pro](https://drama.aanjutawan.pro)

## Fitur

- **47 provider DramaBuzz** dalam satu pemilih provider; **31 provider bisa diputar** (status per 6 Desember 2026).
- **Katalog lengkap per provider** (tab Jelajahi) dengan pagination Load More dan jumlah judul.
- **Kategori per provider** dan **pencarian lintas provider** sekaligus.
- **Pemutar HLS** (hls.js) dengan pemilih kualitas, subtitle Indonesia, dan tombol **unduhan** video.
- **Langganan Rp25.000 / 1 bulan** untuk semua drama; episode 1–2 gratis sebagai preview, episode berikutnya terkunci sampai langganan aktif.
- Proxy media lewat server sendiri, jadi tidak ada kartu izin per-host di browser.
- Cache katalog 15 menit dengan fallback data terakhir saat API lambat.

## Stack

- **Bun** + **TypeScript**
- **React 19** (client)
- **drizzle-orm** + **SQLite** (server)
- **Tailwind CSS 4**

## Menjalankan lokal

```bash
bun install
bun run build        # build server + client
bun run typecheck    # cek tipe client & server
```

Repo ini adalah source publik dari sebuah Hatch space; server dijalankan oleh
runtime space (entry `client/dist/index.html`, lihat `space.json`).
Untuk menjalankan di server sendiri / Hostinger, lihat [DEPLOY.md](DEPLOY.md).

## Konfigurasi

Salin `.env.example` menjadi `.env` dan isi nilainya:

```bash
cp .env.example .env
```

| Variabel | Keterangan |
| --- | --- |
| `DRAMA_BUZZ_API_KEY` | Kunci API DramaBuzz |
| `PORT` | Port server (default `3000`) |
| `STORAGE_DIR` | Direktori data SQLite & media (default `./data`) |
| `FFMPEG_PATH` | Path binary ffmpeg untuk transcode HEVC → H.264 |

> Catatan: server standalone (`server.mjs`) membaca `DRAMA_BUZZ_API_KEY`
> dari env var dan me-seed-nya ke database internal (settings key
> `dracin_api_key`) saat startup bila database belum punya kunci. Jadi di
> deployment, kunci cukup diisi lewat env var — tidak perlu lewat panel
> admin aplikasi ("Hubungkan API Key").

## Keamanan

**Kunci API tidak pernah di-commit.** File `.env`, database (`*.db`), dan
folder penyimpanan media sudah ada di `.gitignore`. Jangan pernah menempel
kunci API di issue, commit, atau file apa pun di repo ini.

## Lisensi

Source tersedia untuk keperluan pemilik situs. Konten drama berasal dari
provider pihak ketiga (DramaBuzz) dan tunduk pada ketentuan masing-masing
provider.
