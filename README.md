<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/ikon-gelap.svg">
    <img src="docs/ikon.svg" width="96" height="96" alt="Ikon korokk: gerbang mihrab dengan prompt terminal">
  </picture>
</p>

<h1 align="center">Studio</h1>

<p align="center">Editor blog, feed idea dan statistik untuk <a href="https://korokk.com">korokk.com</a></p>

Editor blog untuk [korokk.com](https://korokk.com/blog/). Tulis dalam browser (PC atau phone), upload gambar, dan tekan **Terbit**. Studio commit post terus ke repo [Kengkorok.github.io](https://github.com/Kengkorok/Kengkorok.github.io), dan GitHub Pages siarkan dalam ~1 minit.

Jalan dalam Docker di server rumah, dibuka melalui Cloudflare Tunnel dan dikunci dengan Cloudflare Access.

## Ciri

- **Editor:**
  - Tebal, condong, garis bawah, pautan, H2/H3, senarai, petikan, garis pemisah dan gambar.
  - Menu kecil muncul bila teks dipilih.
  - Butang `</>` tukar ke HTML mentah dan balik.
  - **Jadual:** butang jadual dalam toolbar masukkan jadual 3x3. Tekan lagi dalam jadual untuk tambah/buang baris atau lajur, tukar baris tajuk, atau padam jadual.
  - Perenggan dalam editor rata kiri-kanan (justify).
- **Tag:** cadangan dari tag yang pernah diguna, supaya ejaan tag kekal seragam.
- **Sumber:** satu atau lebih link sumber setiap post (butang **+ Tambah sumber**). Keluar sebagai kotak "Sumber" di hujung post.
- **Gambar:**
  - Tampal, seret atau pilih fail.
  - Gambar dikecilkan ke WebP (lebar maks 1600px) dan metadata (termasuk lokasi GPS) dibuang.
  - Masa terbit: thumbnail 480px (`thumb-<hash>.webp`) dijana dari cover untuk senarai blog, dan `width`/`height` ditambah pada gambar dalam isi supaya halaman tak melompat masa dimuat.
- **Video:**
  - Upload (butang, tampal atau seret) sehingga 1GB dan 10 minit. Dihantar dalam cebisan 32MB sebab Cloudflare hadkan 100MB setiap permintaan.
  - ffmpeg tukar ke MP4 H.264 (sisi panjang maks 1280px), buang metadata dan jana poster WebP. Hasil mesti bawah 45MB supaya repo laman kekal kecil.
  - Video panjang: butang YouTube (atau tampal link YouTube terus), embed guna youtube-nocookie.com.
  - TikTok: tampal link video TikTok (termasuk link pendek `vt.tiktok.com`) untuk embed.
- **Draf:** disimpan automatik dalam SQLite di server. GitHub hanya dapat commit bila kau tekan Terbit.
- **Gambar AI** (Image API OpenRouter, butang tersorok tanpa `OPENROUTER_API_KEY`):
  - **Cover:** butang **Jana dengan AI** dalam Tetapan. Prompt lalai dari tajuk dan ringkasan, gambar dipotong ke 1600x838 WebP.
  - **Dalam isi:** butang ✦ dalam toolbar. Prompt lalai dari teks dipilih atau perenggan di kursor (dengan tajuk sebagai konteks). Pilih nisbah 16:9, 1:1, 4:5 atau 9:16. Gambar masuk selepas perenggan tu, teks alt diisi dari prompt.
  - Dijana di belakang (job), jadi kau boleh terus menulis dan tak kena had 100 saat Cloudflare. Muat semula halaman semasa menjana pun masih sambung.
  - Pilih gambar AI, tekan **Jana semula** untuk ubah prompt atau nisbah. Prompt setiap gambar disimpan dalam draf (`ai_prompts`), tak masuk HTML post.
  - Kos setiap jana dipaparkan.
  - **Muat turun:** butang **Muat turun** bawah cover AI, dan dalam menu terapung bila gambar AI dalam isi dipilih. Fail yang dimuat turun ialah WebP yang sama macam dalam post (nama `<slug>-<fail>.webp`). Gambar asal dari OpenRouter tak disimpan.
  - **Libatkan aku:** kotak dalam dialog jana (cover dan isi). Gambar muka dalam `data/rujukan/` (JPG/PNG/WebP, maks 4, potong ke kepala dan bahu) dihantar sebagai `input_references`, dan prompt minta ilustrasi, bukan foto. Kotak tersorok kalau folder kosong. Gambar rujukan tak masuk repo.
- **Pin:** kotak **Pin di laman utama** dalam Tetapan. Post yang dipin keluar paling atas dalam "Tulisan terkini" korokk.com (`pin: true`). Hanya satu pin: bila post yang dipin diterbit, Studio buang `pin: true` dari post lain yang dipin dalam commit yang sama.
- **Panel Tetapan boleh dilaras:** seret garisan di tepi kiri panel (300 hingga 720px), atau fokus pada garisan dan tekan anak panah kiri/kanan. Dua klik untuk set semula ke 380px. Lebar disimpan dalam pelayar.
- **Imej OG automatik:** post tanpa cover dapat kad 1200x630 bertajuk untuk pratonton link WhatsApp/Threads.
- **Pratonton:** guna CSS blog sebenar dari korokk.com.
- **Post lama:** post yang dah terbit (termasuk yang ditulis dalam Markdown) boleh dibuka dan dikemas kini.
- **Moderasi komen:** luluskan atau padam komen "nama sahaja" dari Worker `komen`.
- **Penulis agent AI:** Claudrok (Claude) dan korokGPT (ChatGPT) boleh hantar draf melalui API atau connector MCP. Draf masuk dengan lencana penulis dan kau terbit sendiri. Lihat [Agent](#agent).
- **Feed idea kandungan:** berita dari RSS, Threads (melalui RSSHub), Google News dan Leek Duck, dikumpul ikut kategori (Teknologi, Hiburan, Agama, Isu Semasa).
  - Ditarik setiap 30 minit. Claude Haiku terjemah tajuk ke BM, ringkaskan dalam 15 patah perkataan, dan tolak item yang tak relevan.
  - "Tapisan" setiap sumber beritahu Claude berita jenis apa yang diambil; "buang" terus tolak item yang ada kata kunci tertentu.
  - Sumber dan kategori diurus dalam Studio (**Feed → Urus sumber**). Item disimpan 14 hari.
- **Bank idea kandungan:** tab **Idea** simpan idea video supaya tak hilang.
  - Taip idea terus (tampal link TikTok/YouTube kalau ada rujukan), atau tekan **→ Idea** pada berita dalam Feed.
  - Dari phone: share video TikTok ke channel Discord `#bank-idea`. Sesi `claude-komen` muat turun, transkrip dan pecahkan video (hook, struktur, gaya, isi, sudut versi BM) dan simpan ke sini.
  - Status: Simpan → Pilih → Skrip → Rakam → Terbit (atau Buang). Setiap idea ada nota sendiri, analisa, transkrip, skrip dan embed video rujukan. Disimpan automatik.
  - Link rujukan yang sama tak jadi pendua: nota baru ditambah pada idea sedia ada.
  - Thumbnail disimpan dalam `data/uploads/idea/` (link CDN TikTok luput).
- **Jadual media sosial:** tab **Jadual** papar post TikTok dan YouTube dari [Zernio](https://zernio.com), serta Instagram, Facebook dan Threads dari [Buffer](https://buffer.com), dalam satu kalendar sebulan bermula Isnin.
  - Grid papar ikon platform sahaja. Tekan kotak tarikh untuk senarai preview hari tu (thumbnail, masa, status), atau tekan ikon untuk terus ke butiran post. Di telefon, senarai keluar di bawah grid.
  - Baca sahaja: jadual diurus dan auto-post kekal di Zernio dan Buffer. Perlu `ZERNIO_API_KEY` dan `BUFFER_API_KEY` (key read-only) dalam `.env`. Kalau satu key tiada atau gagal, sumber yang lagi satu tetap dipapar.
  - Setiap post ialah satu ikon platform. Ikon pudar = dah terbit, titik merah = gagal atau masa dah lepas tapi belum terbit.
  - Klik ikon untuk caption penuh, status, mesej ralat dan pautan ke video. Kalau idea dalam bank ada `zernio_post_id` yang sama, keluar butang **Buka idea**.
  - Masa dalam waktu Malaysia. Data disimpan dalam cache 5 minit; **Muat semula** tarik terus dari Zernio dan Buffer. Draf, post dibatalkan dan post yang ditulis terus dalam app Threads/IG tak dipapar.
  - Telefon: tekan hari untuk senarai post di bawah grid, kemudian tekan post untuk butiran.
- **Laman utama:** tab **Laman** sunting isi korokk.com tanpa kod, dari PC atau phone.
  - Atas & hero, projek Lab (video, gambar atau tiga skrin phone), perenggan peralatan, seksyen kad, milestone, sosial, footer dan SEO.
  - Seksyen kad boleh ditambah dan disusun (contoh Kerjaya, Pembelajaran & Kemahiran). Visual kad: gambar, nombor besar, terminal, papan tile atau tiada. Kad boleh dipindah antara seksyen.
  - Setiap senarai ada tambah, buang dan ↑ ↓. Link yang tak selamat (contoh `javascript:`) ditanda merah dan dibuang masa simpan.
  - Pratonton render templat sebenar dari repo (liquidjs). Terbit jadi satu commit; kalau `_data/laman.yml` diubah di luar Studio sejak draf dibuka, Studio tanya dulu sebelum tulis ganti.
- **Statistik:** page view dan pelawat (sepanjang masa, 7 hari lepas, tahun ini), post paling dibaca, bilangan post dan komen.
  - Dikira oleh `main.js` di laman (`/hit` pada Worker `komen`, jadual `lawatan` dalam D1).
  - Browser yang buka Studio dapat cookie `korok_abai` pada `.korokk.com` dan tak dikira. Peranti lain: buka `korokk.com/?abai=1` sekali (`?abai=0` untuk batal).
  - Bilangan komen GitHub (giscus) perlukan permission **Discussions: Read** pada token.
- **Tema:** cerah/gelap ikut sistem, dengan butang tukar.
- **Log keluar:** butang di bar atas simpan perubahan dulu, kemudian tamatkan sesi Cloudflare Access (untuk semua app yang guna Access yang sama).
- **Phone:** toolbar duduk di atas papan kekunci.

## Pasang di server rumah

### 1. Token GitHub

GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token:
- Repository access: **Only select repositories** → `Kengkorok.github.io`
- Permissions: **Contents: Read and write**
- Pilihan: **Discussions: Read**, untuk bilangan komen giscus dalam Statistik

### 2. Cloudflare Tunnel dan Access

Zero Trust dashboard:
1. **Networks → Tunnels** → pilih tunnel `korok-tunnel` → **Public hostname** → Add:
   - Subdomain `studio`, domain `korokk.com`
   - Service: `HTTP` → `localhost:8460`
2. **Access → Applications** → Add an application → **Self-hosted**:
   - Domain `studio.korokk.com`
   - Policy: Allow, Include → Emails → email kau
   - Selepas simpan, salin **Application Audience (AUD) Tag** dari tab Overview
3. Nama team ada di **Settings → Custom Pages** (contoh `nama-team.cloudflareaccess.com`).

### 3. Jalankan

```bash
cp .env.example .env    # isi GITHUB_TOKEN, ACCESS_*, KOMEN_ADMIN_TOKEN
docker compose up -d --build
```

Buka https://studio.korokk.com.

Port hanya dibuka di `127.0.0.1:8460`, jadi Studio tak boleh dicapai dari LAN atau internet kecuali melalui tunnel. Server juga sahkan JWT Cloudflare Access pada setiap permintaan. Tanpa `ACCESS_TEAM_DOMAIN` dan `ACCESS_AUD`, Studio mengunci diri.

### 4. Auto-deploy (push → live)

`deploy.sh` tarik `main` terkini dari GitHub, bina semula imej, dan tunggu `healthz` lulus. Skrip ni idempotent: kalau tiada commit baharu, ia berhenti tanpa buat apa-apa. Kalau ada fail belum commit di server, ia **tak** deploy (supaya kerja tak hilang).

Server rumah tak boleh dicapai dari GitHub, jadi deploy dicetuskan oleh timer pada server sendiri, bukan webhook:

```bash
mkdir -p ~/.config/systemd/user

cat > ~/.config/systemd/user/studio-deploy.service <<'EOF'
[Unit]
Description=Auto-deploy Studio (git pull + docker compose build)
After=network-online.target

[Service]
Type=oneshot
WorkingDirectory=/home/safibnrahman/studio
Environment=PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
# guard: sebelum deploy.sh ada dalam branch server, timer cuma langkau (tak error)
ExecStart=/usr/bin/bash -c 'if [ -x deploy.sh ]; then exec ./deploy.sh; fi; echo "deploy.sh belum ada pada branch ini — langkau"'
EOF

cat > ~/.config/systemd/user/studio-deploy.timer <<'EOF'
[Unit]
Description=Semak repo Studio setiap 2 minit untuk update baharu

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min
Persistent=true
Unit=studio-deploy.service

[Install]
WantedBy=timers.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now studio-deploy.timer
```

Kalau timer perlu jalan walaupun tiada sesi login: `loginctl enable-linger $USER` (server ni dah aktif).

Semak status dan log:

```bash
systemctl --user list-timers studio-deploy.timer
journalctl --user -u studio-deploy -n 30 --no-pager
```

Manual: `./deploy.sh`. Pull tanpa bina semula: `SKIP_BUILD=1 ./deploy.sh`.

## Env

| Env | Wajib | Guna |
| --- | --- | --- |
| `GITHUB_TOKEN` | ya | Token fine-grained, Contents read/write untuk repo blog |
| `GITHUB_REPO` | | Default `Kengkorok/Kengkorok.github.io` |
| `GITHUB_BRANCH` | | Default `main` |
| `SITE_URL` | | Default `https://korokk.com` |
| `ACCESS_TEAM_DOMAIN` | ya | Contoh `nama-team.cloudflareaccess.com` |
| `ACCESS_AUD` | ya | AUD tag aplikasi Access |
| `ACCESS_EMAILS` | | Senarai email dibenarkan (koma). Lapisan kedua selepas polisi Access |
| `KOMEN_API` | | URL Worker komen, contoh `https://komen.sa7one.workers.dev` |
| `KOMEN_ADMIN_TOKEN` | | `ADMIN_TOKEN` Worker komen |
| `AGENT_TOKENS` | | `claudrok:token,korokgpt:token`. Token untuk agent AI |
| `NOTIFY_WEBHOOK` | | Webhook Discord untuk notifikasi draf baru dari agent |
| `STUDIO_URL` | | Default `https://studio.korokk.com`. Dipakai dalam link yang dipulangkan kepada agent dan connector MCP |
| `ANTHROPIC_API_KEY` | | Untuk Feed: Claude Haiku terjemah dan ringkas berita. Tanpanya, item feed tak diproses |
| `OPENROUTER_API_KEY` | | Untuk Cover AI. Tanpanya, butang **Jana dengan AI** tersorok |
| `OPENROUTER_IMAGE_MODEL` | | Default `meta/muse-image` |
| `OPENROUTER_IMAGE_STYLE` | | Gaya asas yang ditambah di hujung setiap prompt cover. Kosong = gaya lalai |
| `RSSHUB_URL` | | Default `http://rsshub:1200` (servis dalam `compose.yaml`). Untuk sumber Threads |

## Agent

Agent AI hantar draf ke `/api/agent/*` dengan header `Authorization: Bearer <token>`. Token menentukan nama penulis, jadi agent tak boleh menyamar. Agent hanya boleh buat, baca dan ubah draf sendiri yang belum terbit. Terbit tetap dibuat dalam Studio.

| Laluan | Guna |
| --- | --- |
| `GET /api/agent/saya` | Semak token: nama penulis |
| `GET /api/agent/gaya` | Panduan gaya tulisan (Markdown) |
| `GET /api/agent/tags` | Tag sedia ada dan bilangan post |
| `GET /api/agent/panduan` | `saya`, `gaya` dan `tags` dalam satu JSON (untuk GPT Action) |
| `POST /api/agent/drafts` | Buat draf baru |
| `GET /api/agent/drafts/:id` | Baca draf sendiri |
| `PUT /api/agent/drafts/:id` | Ubah draf sendiri (sebelum terbit) |
| `GET /api/agent/idea` | Senarai idea aktif (`?status=`, `?jenis=`, `?q=`, `?siri=`) |
| `GET /api/agent/idea/:id` | Baca satu idea penuh |
| `POST /api/agent/idea` | Simpan idea (`tajuk`, `nota`, `jenis`, `rujukan_url`, `pencipta`, `caption`, `stat`, `transkrip`, `analisa`, `thumb_base64`...). Link sama: idea lama dikemas kini, `pendua: true` |
| `PUT /api/agent/idea/:id` | Ubah idea (status, skrip, analisa...). Agent tak boleh padam idea |

Contoh badan `POST /api/agent/drafts`:

```json
{
  "title": "Event Pokémon GO Hujung Minggu Ni",
  "description": "Satu ayat ringkasan, maksimum 200 aksara.",
  "markdown": "Aku baru terbaca...\n\n## Apa yang ada?\n\n- ...",
  "tags": ["pokemon-go", "teknologi"],
  "sumber": [
    { "url": "https://pokemongolive.com/...", "title": "Pokémon GO Live" },
    { "url": "https://leekduck.com/events/...", "title": "Leek Duck" }
  ],
  "cover": { "dari_sumber": true, "alt": "Terangkan gambar", "kredit": "Gambar: Niantic" }
}
```

- **Isi:** `markdown` atau `html`. Skrip, iframe, pengendali event dan link `javascript:` dibuang.
- **Sumber:** senarai `{ url, title }`, sumber utama dulu (maksimum 10). Satu objek `{ url, title }` masih diterima.
- **Tag:** disatukan dengan tag sedia ada yang ejaannya hampir sama (technology → teknologi). Maksimum 8.
- **Cover:** satu daripada yang berikut. Kalau gambar gagal diambil, draf guna kad OG auto dan jawapan ada `amaran`.
  - `{ "url": "https://..." }`
  - `{ "dari_sumber": true }`: og:image halaman sumber
  - `{ "base64": "..." }`: gambar AI
  - `openaiFileIdRefs` (medan atas, dari GPT Action): gambar dari perbualan ChatGPT, kredit lalai "Gambar: dijana AI"
  - `{ "auto": true }`: kad OG auto
- **Gambar dari internet:** hanya `https` ke alamat awam, maksimum 15MB.
- **Token salah:** 10 cubaan gagal dari satu IP dalam 15 minit disekat sementara (429).

**Claudrok** ada dua jalan:
- **Claude Code** di mesin homelab: skill `claudrok` panggil `127.0.0.1:8460` terus.
- **Connector MCP claude.ai** (chat, Cowork, phone): tambah connector `https://studio.korokk.com/mcp`. Alat: `panduan`, `buat_draf`, `baca_draf`, `ubah_draf`, dan untuk bank idea `simpan_idea`, `senarai_idea`, `baca_idea`, `ubah_idea`. Auth guna OAuth 2.1 + PKCE dan hanya terima callback rasmi claude.ai. Halaman **Benarkan** (`/oauth/authorize`) kekal di belakang Cloudflare Access, jadi hanya kau boleh sambung connector baru. Laluan `/mcp`, `/oauth/token`, `/oauth/register` dan `/.well-known/*` perlu dibuka (Bypass) di Cloudflare Access.

**korokGPT** ialah Custom GPT dengan Action ke `https://studio.korokk.com/api/agent`. Skema dan arahannya ada dalam [`agent/korokgpt/`](agent/korokgpt/). Laluan `/api/agent` perlu dibuka (Bypass) di Cloudflare Access; laluan Studio lain kekal dikunci.

Panduan gaya ada dalam [`agent/gaya-tulisan.md`](agent/gaya-tulisan.md). Untuk ubah tanpa bina semula container, salin ke `data/gaya-tulisan.md` dan sunting salinan tu.

## Macam mana post disimpan

Terbit menghasilkan **satu commit** yang mengandungi:
- `_posts/TARIKH-slug.html`: front matter (tajuk, ringkasan, tag, imej, thumbnail, penulis, senarai sumber, `cover`, `komen`, `pin`) dan isi HTML dalam `{% raw %}` supaya Liquid tak usik teks.
- `assets/blog/TAHUN/slug/*.webp`: gambar (dan poster video) yang digunakan.
- `assets/blog/TAHUN/slug/thumb-<hash>.webp`: thumbnail 480px dari cover.
- `assets/blog/TAHUN/slug/*.mp4`: video yang diupload.
- `assets/blog/TAHUN/slug/og.png`: imej OG automatik (kalau tiada cover).

Mesej commit: `post: <tajuk>` atau `kemas kini: <tajuk>`, dengan baris "Diterbitkan dari Studio" (tiada email).

Kalau slug atau tarikh post lama ditukar, fail lama dibuang dalam commit yang sama. **Tarik balik** buang fail post dari repo, tapi draf kekal dalam Studio.

**Laman utama** (tab Laman) pula commit `_data/laman.yml` dan media baru ke `assets/laman/`, dengan mesej `laman: kemas kini laman utama`. Media dalam `assets/laman/` yang tak dirujuk lagi dibuang dalam commit yang sama; aset asal dalam `assets/lab/` tak diusik. `index.html` laman ialah templat Liquid yang baca fail data tu (`_includes/laman/*`).

## Backup

Semua draf, gambar belum terbit, feed, bank idea dan token connector ada dalam folder `data/` (`studio.db` dan `uploads/`). Lepas terbit, fail dalam `uploads/<id>/` yang tak dipakai lagi (contohnya gambar AI yang dijana semula atau cover lama) dibuang sendiri. Fail yang kurang 10 minit dibiar dulu, kalau-kalau job AI masih berjalan.

[`backup-hdd.sh`](backup-hdd.sh) backup folder tu ke HDD setiap hari (cron 03:30) dan simpan 14 salinan terakhir. `studio.db` guna mod WAL, jadi skrip ambil snapshot melalui API backup SQLite dan semak `integrity_check`, bukan `cp` biasa. Log ditulis ke `backup-hdd.log` (tak di-commit).

## Pembangunan

```bash
npm install
cp .env.example .env
npm run dev     # ALLOW_NO_AUTH=1, http://127.0.0.1:8460
npm test        # node --test, tiada dependency tambahan
```

Perlukan `ffmpeg` dalam PATH untuk video.

Kod: `server/` (Hono, node:sqlite, sharp, ffmpeg, Anthropic SDK) dan `client/` (TipTap, dibundle dengan esbuild).

Peta ringkas `server/`:

| Fail | Isi |
|---|---|
| `fields.js` | Senarai medan post (front matter). Tambah medan baru di sini: lajur DB, baca/tulis fail dan semakan editor ikut sendiri |
| `post.js` | Tukar antara draf dan fail `_posts/*.html` |
| `publish.js` | Terbit: `bina()` sediakan fail commit (tanpa kesan sampingan), `terbit()` commit, nyahpin post lain dan buang upload lama |
| `config.js` | Env dan laluan data |
| `net.js` | Fetch selamat ke alamat awam sahaja (agent dan feed) |
| `jadual.js` | Tab Jadual dari Zernio dan Buffer |
| `teks.js` | `slugify`, `cleanSumber` |

## Kredit

Ikon dari brand korokk (gerbang mihrab dengan prompt terminal), sama macam favicon korokk.com. Dua versi: [`docs/ikon.svg`](docs/ikon.svg) untuk mod cerah (kotak terakota, simbol krim) dan [`docs/ikon-gelap.svg`](docs/ikon-gelap.svg) untuk mod gelap (kotak krim, simbol terakota). Favicon dan ikon di bar atas Studio bertukar ikut tema.

Font [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) dan [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) dalam `fonts/` di bawah [SIL Open Font License](fonts/OFL.txt).
