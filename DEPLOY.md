# Deploy "aanjutawan drama" ke Hostinger (drama.aanjutawan.pro)

Paket ini = build v22 yang sudah jadi + adapter `server.mjs`. **Tidak ada
langkah build.** Yang dibutuhkan di server: Node.js 20, `npm install`,
env var, dan startup file `server.mjs`.

> Subdomain `drama.aanjutawan.pro` sudah ada di akun Hostinger
> (aanjutawan.pro, Cloud Startup). Bila belum ada, buat dulu di
> hPanel → Domains → Subdomains → `drama` → domain `aanjutawan.pro`.

## Opsi A — upload ZIP via File Manager (cara utama)

### 1. Upload paket

1. Di hPanel, buka **Websites → drama.aanjutawan.pro → Dashboard** (atau
   **File Manager**).
2. Buat aplikasi Node.js baru bila belum ada: **Websites → Add Website →
   Web App → Node.js** (atau di dashboard subdomain: **Node.js**).
   - **Node.js version: 20.x** (18/22/24 juga bisa, tapi 20 yang ditargetkan).
   - **Application root / folder aplikasi:** folder subdomain
     `drama.aanjutawan.pro` (hPanel yang menentukan path persisnya,
     contoh: `/home/u877205344/drama.aanjutawan.pro`).
   - **Startup file: `server.mjs`**
   - **Application mode: production**
3. Upload `aanjutawan-drama-hostinger-v22.zip` lewat **File Manager** ke
   folder aplikasi, lalu **Extract** di sana. Pastikan hasil ekstrak
   langsung berisi `server.mjs`, `package.json`, `client/`, `server/`,
   `drizzle/`, `vendor/` di root folder aplikasi (bukan di dalam
   subfolder tambahan).
4. Bila hPanel menawarkan **Git deployment** sebagai gantinya, pakai
   Opsi B di bawah — jangan campur keduanya.

### 2. Install dependensi

Di hPanel → aplikasi Node.js → **terminal / SSH** (atau menu install yang
disediakan hPanel), jalankan dari folder aplikasi:

```bash
npm install
```

Hanya 2 dependensi runtime: `drizzle-orm 0.45.2` + `@libsql/client 0.14.0`
(`package-lock.json` ikut di paket, jadi versi terkunci). Jangan jalankan
`npm run build` — tidak ada build step di paket ini.

### 3. Isi environment variables

Di hPanel → aplikasi Node.js → **Environment Variables**, isi (jangan
pernah menulis nilai ini di file/chat/laporan):

| Variabel | Nilai |
| --- | --- |
| `DRAMA_BUZZ_API_KEY` | Kunci DramaBuzz (tanpa spasi). Di-seed ke `app.db` bila DB kosong. |
| `STORAGE_DIR` | Path absolut folder data **di luar folder web mana pun**: `/home/u877205344/drama-data`. Folder di dalam `public_html` atau di dalam folder aplikasi ikut terhapus saat deploy ulang; `server.mjs` menolaknya dan otomatis memakai `~/drama-data`. |
| `FFMPEG_PATH` | `./vendor/ffmpeg` (relatif terhadap folder aplikasi; sudah termasuk di paket). |
| `ADMIN_TOKEN` | String acak panjang (32+ karakter). Dipakai untuk header `x-admin-token` pada aksi `saveApiKey` / `removeApiKey`. BUKAN token halaman Admin (lihat catatan di bawah). |
| `NODE_ENV` | `production` |
| `TMPDIR` | Opsional, contoh `/home/u877205344/drama.aanjutawan.pro/tmp`. Bila kosong, memakai `/tmp`. |
| `PORT` | **Diisi otomatis oleh Hostinger** — jangan isi manual. |

Catatan:

- **Jangan buat file `.env` di server** bila hPanel sudah menyediakan
  Environment Variables — pakai menu itu. File `.env` hanya untuk uji lokal.
- `STORAGE_DIR` harus writable oleh proses Node. Folder `data/` dibuat
  otomatis saat startup (DB + blobs mulai kosong; media disiapkan ulang
  on-demand).
- `ADMIN_TOKEN` wajib: tanpa itu, `saveApiKey` / `removeApiKey` selalu
  403 (sengaja).
- **Token admin halaman Admin (v22) BERBEDA dari `ADMIN_TOKEN` di atas:**
  dibuat sekali lewat form setup di situs (Pengaturan → Admin
  Langganan), tersimpan di `app.db` (settings key `admin_token`), dan
  dipakai untuk melihat daftar langganan + menyetujui pesanan. Token
  ini tidak ada di env var dan tidak pernah ditampilkan lagi setelah
  dibuat — simpan baik-baik.

### 4. Start / restart

1. Pastikan **Startup file** = `server.mjs`.
2. Klik **Restart** (atau **Start**) pada aplikasi Node.js di hPanel.
3. Tunggu sampai log menampilkan `ready`. Log startup yang benar:
   - `loaded 35 actions from server/dist/actions.js`
   - `loaded 8 privileged handlers (in-process)`
   - `ffmpeg dir on PATH: .../vendor/ffmpeg`
   - `DramaBuzz key: seeded into app.db from DRAMA_BUZZ_API_KEY env var`
     (atau `already present in app.db` bila restart dengan DB lama)
   - `aanjutawan drama listening on 0.0.0.0:<PORT> ...` lalu `ready`
   - Nilai kunci TIDAK PERNAH muncul di log — bila muncul, itu kebocoran,
     segera rotasi kunci.

### 5. Verifikasi (lakukan semua, dari HP + laptop)

1. `https://drama.aanjutawan.pro/` membuka halaman (judul "aanjutawan drama").
2. `https://drama.aanjutawan.pro/healthz` menampilkan JSON
   (`ok: true`, `actions: 35`, `keyConfigured: true`,
   `adminTokenConfigured: true`, `ffmpegDir` terisi).
3. Home feed + tab Jelajahi + cari "cinta" memuat (DramaBox, FlexTV,
   NetShort, ShortMax).
4. Putar Melolo Ep. 1 "Pesona Kupu-Kupu Malam" — cold prepare selesai,
   video jalan (kriteria lolos yang sudah ditetapkan sebelumnya).
5. Putar iDrama Ep. 1 (transcode playlist) jalan; Ep. 2 menampilkan pesan
   kunci provider (perilaku yang diharapkan, bukan bug).
6. Putar FlexTV "Dibuang Sang Alpha, Jadi Ratu Naga" Ep. 1 jalan.
7. Download MP4 (DramaBox) dan HLS (FlexTV) menghasilkan file.
8. Langganan Rp35.000: daftar → pilih metode bayar (QRIS/bank/e-wallet)
   → bayar → konfirmasi via WhatsApp → admin menyetujui di halaman
   Admin (Pengaturan → Admin Langganan) → status aktif 30 hari; episode
   1–2 gratis, episode 3+ terkunci sebelum langganan.
   - Persetujuan memakai token admin halaman Admin (dibuat lewat form
     setup saat pertama membuka halaman Admin), BUKAN header
     `x-admin-token` env. Tanpa token admin yang benar, penyetujuan
     ditolak dengan pesan "Token admin salah.".
   - Login member memakai nomor WhatsApp langganan; yang masih pending
     tetap terkunci sampai disetujui.
9. Cek keamanan: `POST /actions` `saveApiKey` tanpa header
   `x-admin-token` → 403; `confirmSubscriptionPaid` tanpa token admin
   halaman Admin → ditolak.
10. Restart aplikasi hPanel → situs kembali normal; blob yang sudah jadi
    tetap terputar; prepare yang terpotong dimulai ulang dengan benar.
11. Cek kuota disk & NPROC setelah 24 jam pemakaian; catat laju tumbuh
    `data/blobs/` (tiap episode pertama kali disiapkan ≈ 5–35 MB).

### 6. Bila ada yang gagal

- **Halaman tidak terbuka / 503:** cek log aplikasi hPanel; pastikan
  `npm install` selesai dan startup file `server.mjs`.
- **`keyConfigured: false` di /healthz:** `DRAMA_BUZZ_API_KEY` belum terisi
  di Environment Variables, atau ada spasi — isi ulang lalu restart.
- **"API DramaBuzz belum terhubung" di situs:** sama seperti di atas; atau
  egress ke `api.dramabuzz.sbs` diblokir — cek dari SSH:
  `curl -s https://api.dramabuzz.sbs/api/status?key=<redacted>` (jangan
  tempel kunci di log/chat; cukup lihat status HTTP-nya).
- **Video HEVC / iDrama tidak jalan:** cek `ffmpegDir` di /healthz dan
  jalankan `vendor/ffmpeg/ffmpeg -version` via SSH. Bila binary tidak bisa
  dieksekusi di CloudLinux, itu blocker — laporkan, jangan paksa.
- **Prepare mentok di "Menyiapkan video…":** cek folder job
  `tmpdir()/aanjutawan-media-jobs` dan log; transcode berjalan detached,
  jadi request 120 detik Hostinger tidak mematikannya — tapi restart
  aplikasi di tengah transcode akan mematikannya (prepare dimulai ulang,
  normal).

## Opsi B — deploy dari GitHub (repo aanjutawan-drama)

Repo: `https://github.com/aanjutawan05/aanjutawan-drama` (berisi source +
`server.mjs` + `client/dist/` + `server/dist/` + `drizzle/` + `.env.example`).

```bash
git clone https://github.com/aanjutawan05/aanjutawan-drama.git
cd aanjutawan-drama
npm install
cp .env.example .env   # isi nilai sebenarnya, JANGAN commit .env
node server.mjs
```

Lalu di hPanel arahkan aplikasi Node.js subdomain `drama.aanjutawan.pro`
ke folder hasil clone ini, startup file `server.mjs`, dan isi Environment
Variables seperti Opsi A langkah 3. Update berikutnya: `git pull` +
restart aplikasi (tidak perlu rebuild — `dist/` sudah jadi di repo).
Migrasi DB baru (mis. `0004` di v22) diterapkan otomatis saat startup —
restart wajib agar migrasi jalan sebelum kode baru dipakai.

> `vendor/ffmpeg/` **tidak ada di repo GitHub** (150 MB, di luar repo agar
> clone tetap ringan). Untuk Opsi B, unduh ffmpeg statis terpisah dan letakkan
> di `vendor/ffmpeg/` (ffmpeg + ffprobe + `chmod +x`), atau isi `FFMPEG_PATH`
> ke lokasi ffmpeg di server. Paket ZIP (Opsi A) sudah menyertakannya.

## Yang TIDAK boleh dilakukan

- Jangan commit/upload `.env`, `data/`, `*.db`, atau `blobs/` ke GitHub —
  berisi kunci API + data pelanggan (nama + nomor WhatsApp).
- Jangan ubah `client/dist/` atau `server/dist/` dengan tangan — rebuild
  hanya lewat builder Muse, lalu paket ulang.
- Jangan bagikan `ADMIN_TOKEN` atau kunci DramaBuzz di chat, issue, atau
  laporan.
