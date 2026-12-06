# Deploy ke Hostinger (drama.aanjutawan.pro)

Ringkasan langkah deploy. Detail teknis mengikuti setup hosting yang sudah
dipakai situs ini (Node.js di Hostinger, subdomain `drama.aanjutawan.pro`).

## 1. Siapkan server

- Buat/pakai subdomain `drama.aanjutawan.pro` yang mengarah ke folder aplikasi.
- Pastikan **Node.js 20+** (atau Bun) dan **ffmpeg** tersedia di server.
  ffmpeg dibutuhkan untuk transcode HEVC → H.264 (mis. episode iDrama).

## 2. Ambil source

```bash
git clone https://github.com/aanjutawan05/aanjutawan-drama.git
cd aanjutawan-drama
bun install
bun run build
```

## 3. Konfigurasi

```bash
cp .env.example .env
```

Isi `.env` dengan nilai sebenarnya (lihat `.env.example`):

- `DRAMA_BUZZ_API_KEY` — kunci API DramaBuzz (jangan commit file ini).
- `PORT`, `STORAGE_DIR`, `FFMPEG_PATH` — sesuaikan dengan server.

Sampai fallback env var selesai (lihat README), kunci API juga bisa diisi
lewat panel admin aplikasi ("Hubungkan API Key") setelah server jalan.

## 4. Jalankan & uji

- Jalankan server (sesuai setup Hostinger: Node app / PM2 / systemd) dan
  pastikan `client/dist/index.html` terlayani.
- Uji ulang di HP setelah deploy: pemutaran video, unduhan, dan semua
  provider — lingkungan Hostinger berbeda dari server pengembangan.

## 5. Perbarui

```bash
git pull
bun install
bun run build
# restart server
```

> Jangan pernah mengunggah file `.env`, database (`*.db`), atau folder
> `data/`/`blobs/` ke server lewat Git — file-file itu tidak ada di repo
> dan harus dibuat/diisi langsung di server.
