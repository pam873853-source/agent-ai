# AGENT AI — 6 PEKERJA

Platform multi-agent AI full-stack dengan enam pekerja AI berkarakter voxel 3D yang bekerja bersama: **KELLY** (koordinator), **RAKA** (frontend), **MISEL** (UI/UX & 3D), **BIMA** (backend), **DIMAS** (QA), dan **LIANA** (bug fixer).

Next.js 16 (App Router) · React 19 · TypeScript · Three.js + React Three Fiber + Drei · Framer Motion · Tailwind CSS 4 · Drizzle ORM + PostgreSQL (Neon) · Zod · Argon2id · SSE streaming.

---

## Fitur utama

| Area | Yang benar-benar berjalan |
|---|---|
| Landing | Hero dengan lineup voxel 3D, **Interactive 3D Office** (6 karakter, meja/monitor/kursi, animasi idle/typing/thinking/talking/walking/success/error, label aktivitas live, klik → zoom kamera + panel info + "Chat With Agent"), Features, How It Works, CTA, Footer. Animasi scroll dua arah, menghormati `prefers-reduced-motion`. |
| Auth | Register, login, logout (termasuk semua perangkat), forgot/reset password (token hash, kedaluwarsa 30 menit), ganti password, profil. Argon2id, sesi di database + cookie HttpOnly/SameSite, CSRF (Origin check), rate limit. |
| Admin | Bootstrap dari env, **wajib ganti password saat login pertama**, RBAC `ADMIN`. Overview, Manage Agents, API Configuration, User Management, Logs, System Settings. |
| Agent | Konfigurasi per agent di database: provider, model, API key (AES-256-GCM, tidak pernah dikirim ke browser), temperature, max tokens, system prompt, timeout, fallback provider/model, status koneksi, **Test Connection** yang memanggil provider sungguhan. |
| Orchestrator | Auto Agent Mode (router), pipeline Kelly → Misel → Raka/Bima → Dimas → Liana → Dimas (loop QA dapat diatur), antrean tugas, status real-time, retry, log tugas, pencatatan token & latensi. |
| Chat Workspace | Streaming SSE, markdown + syntax highlight, salin/unduh kode, lampiran (ZIP/gambar/kode/log, drag & drop, progress), pilih agent atau Auto, stop, regenerate, riwayat & hapus percakapan, panel aktivitas tim. |
| Projects & Files | File hasil agent otomatis disimpan sebagai proyek, file tree, viewer + editor, preview HTML (iframe sandbox), file baru/hapus, unduh ZIP. Upload ZIP diekstrak dengan aman (zip-slip, zip bomb, batas ukuran/jumlah, ekstensi berbahaya). |
| Maintenance | `ONLINE / MAINTENANCE / OFFLINE` disimpan di DB, **ditegakkan di setiap API route** (503), layout server memblokir halaman aplikasi, landing & admin tetap bisa diakses, disiarkan real-time via SSE. |

## Struktur folder

```
agent-ai/
├─ drizzle/                 # migrasi SQL (drizzle-kit)
├─ scripts/                 # migrate.mts, seed.mts (agent default + admin bootstrap)
├─ src/
│  ├─ agents/               # orchestrator, router, registry, llm, workers/*, communication (event bus)
│  ├─ app/
│  │  ├─ (public)/          # landing, about, docs, privacy, terms
│  │  ├─ (auth)/            # login, register, forgot/reset/change password
│  │  ├─ (app)/             # dashboard, workers, workspace, projects, files, history, settings
│  │  ├─ admin/             # admin login + (panel)/ overview, agents, api-config, users, logs, system
│  │  └─ api/               # Route Handlers (auth, chat SSE, events SSE, agents, projects, files, tasks, admin/*)
│  ├─ components/           # ui, shell, landing, office3d (Three.js), chat, dashboard, projects, admin
│  ├─ config/               # definisi agent & provider
│  ├─ hooks/                # useLiveAgents, useMediaFlags
│  ├─ lib/                  # db, schema, auth, api wrapper, settings, ai-providers, security, storage, qa
│  └─ proxy.ts              # redirect rute terlindungi (Next 16 "proxy", pengganti middleware)
├─ tests/unit               # vitest: router, crypto, path/zip-slip, SSRF, ZIP, static QA
├─ tests/e2e                # playwright smoke (desktop + mobile)
└─ .env.example
```

## Skema database (17 tabel)

`users`, `sessions`, `password_resets`, `agents`, `agent_configs`, `conversations`, `messages`, `agent_tasks`, `task_logs`, `projects`, `project_files`, `uploaded_files`, `notifications`, `system_settings`, `admin_logs`, `api_usage`, `rate_limits`. Definisi lengkap: `src/lib/schema.ts`, SQL: `drizzle/0000_init.sql`.

## Menjalankan secara lokal

Prasyarat: Node.js 20.9+ dan PostgreSQL (lokal atau Neon).

```bash
npm install
cp .env.example .env          # lalu isi nilainya
npm run db:setup              # migrasi + seed 6 agent + akun admin
npm run dev                   # http://localhost:3000
```

Isi minimal `.env`:

```
DATABASE_URL=postgresql://...
AUTH_SECRET=<openssl rand -base64 48>
ENCRYPTION_KEY=<openssl rand -base64 48>   # beda dari AUTH_SECRET, jangan diganti setelah ada key tersimpan
ADMIN_USERNAME=OLPI STORE
ADMIN_INITIAL_PASSWORD=AYAKA12
ADMIN_EMAIL=admin@agent-ai.local
APP_URL=http://localhost:3000
```

Login admin di `/admin/login` dengan `OLPI STORE` / `AYAKA12`. Anda **wajib mengganti password** sebelum bisa membuka panel. Password awal hanya dibaca dari environment saat admin pertama dibuat, disimpan sebagai hash Argon2id, dan tidak ada di source code. Setelah admin dibuat, `ADMIN_INITIAL_PASSWORD` boleh dihapus.

## Menghubungkan Neon PostgreSQL

1. Buat proyek di [neon.tech](https://neon.tech) → buat database `agentai`.
2. Salin connection string **pooled** (host berakhiran `-pooler`, dengan `?sslmode=require`) ke `DATABASE_URL`.
3. Jalankan `npm run db:setup`.

## Mengatur API key AI

Ada dua cara, keduanya hanya diproses di server:

1. **Environment variable**: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CUSTOM_AI_API_KEY`. Bisa juga nama env khusus per agent (mis. `OPENROUTER_API_KEY_RAKA`) di Admin → Manage Agents → "Nama env var API key". **BIMA dikunci ke Anthropic Claude** dan selalu memakai `ANTHROPIC_API_KEY` bersama — tidak menerima API key khusus (ditolak di server).
2. **Admin Panel** → Manage Agents → "API key khusus agent": key dienkripsi AES-256-GCM dengan kunci turunan dari `ENCRYPTION_KEY` (format `v2`; data lama `v1` dari `AUTH_SECRET` tetap bisa dibaca), hanya 4 digit terakhir yang ditampilkan.

Lalu klik **Test Connection**. Agent tanpa key berstatus **NOT CONFIGURED**, dan tugasnya akan ditandai `FAILED` dengan alasan yang jelas. Sistem tidak pernah membuat jawaban palsu.

Default provider: Kelly → OpenRouter, Raka & Bima → Anthropic, Liana → OpenAI, Misel & Dimas → Gemini, masing-masing dengan fallback. Semua bisa diubah di admin.

## Tampilan: tiga mode

Tombol di navbar, topbar, halaman login, dan **Settings → Tampilan**: **Sistem** (mengikuti perangkat), **Gelap**, **Terang**. Preferensi tampilan disimpan di perangkat dan diterapkan sebelum render (tanpa kedipan). Kantor 3D sengaja tetap berlatar gelap di kedua mode.

## Deploy ke Vercel

### Deploy pertama tanpa env (mode setup)

Repo ini bisa langsung di-deploy **sebelum** database dan API key disiapkan:

- `npm run vercel-build` melewati migrasi & seed bila `DATABASE_URL` belum ada (build tetap sukses).
- Landing page tampil normal dengan status `SETUP DIPERLUKAN`; semua agent berstatus `NOT CONFIGURED`.
- Halaman login, dashboard, dan admin otomatis diarahkan ke **`/setup`**, yang menampilkan checklist env (hanya status TERISI/BELUM — nilainya tidak pernah ditampilkan) serta status koneksi database.
- Semua endpoint API yang butuh database menjawab `503 {"code":"SETUP_REQUIRED"}` — tidak ada data palsu.

Setelah itu isi `DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY`, `ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD`, `APP_URL` di Vercel → Settings → Environment Variables, lalu **Redeploy**. Build berikutnya menjalankan migrasi + seed, dan `/setup` akan menampilkan "Aplikasi siap digunakan".

### Langkah lengkap

1. Push repo ke GitHub, lalu import di Vercel.
2. Isi Environment Variables (sama seperti `.env`, dengan `APP_URL=https://domain-anda.vercel.app`). Biarkan `STORAGE_PATH` kosong agar upload disimpan di PostgreSQL.
3. Build command: `npm run vercel-build` (migrasi + seed idempoten + `next build`).
4. Streaming chat memakai `maxDuration = 300` detik. Paket Hobby Vercel bisa membatasi durasi fungsi lebih pendek, jadi pipeline panjang mungkin memerlukan paket Pro.

## Perintah

```bash
npm run dev          # development
npm run build        # production build
npm start            # jalankan build
npm run typecheck    # tsc --noEmit
npm test             # unit test (vitest)
npm run test:e2e     # e2e (playwright, butuh server berjalan)
npm run db:generate  # buat migrasi baru setelah ubah schema
```

## Keamanan

Argon2id · sesi DB + cookie HttpOnly/Secure/SameSite=Lax · CSRF via validasi Origin · rate limit berbasis DB (login, register, reset, chat, upload) · RBAC di layout **dan** di setiap API admin · validasi Zod di semua input · API key terenkripsi AES-256-GCM, tidak pernah dikirim ke klien · proteksi zip-slip/zip bomb · sanitasi path · guard SSRF untuk pengujian URL (blok IP privat/metadata) · security headers · preview HTML di iframe `sandbox` tanpa same-origin · log admin untuk setiap aksi sensitif · blokir user langsung mencabut semua sesinya.

## Batasan (jujur)

- **Butuh API key sungguhan.** Tanpa key, agent berstatus NOT CONFIGURED dan tidak menghasilkan jawaban.
- **Tidak ada sandbox eksekusi kode.** Dimas melakukan analisis statis (parser TypeScript/JS untuk sintaks, cek HTML/CSS/JSON, pola keamanan umum) dan menguji URL publik dengan fetch (status, header keamanan, meta, link, aksesibilitas dasar). Dimas tidak menjalankan browser headless atau `npm test` terhadap kode pengguna. Pemeriksaan Python/PHP masih berupa heuristik.
- **Karakter 3D dibuat dari geometri Three.js prosedural** (voxel), bukan file `.glb` hasil rigging.
- **Email reset password** dikirim via Resend jika `RESEND_API_KEY` diisi. Jika tidak, tautan reset hanya dicatat di log server.
- **Realtime memakai SSE dengan polling DB** (bukan WebSocket). Di serverless, koneksi SSE tersambung ulang otomatis setiap ±60 detik.
