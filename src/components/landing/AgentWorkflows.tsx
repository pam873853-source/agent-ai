"use client";

import { motion } from "framer-motion";
import { ArrowRight, ArrowDown } from "lucide-react";
import { AGENTS_PUBLIC } from "@/config/agent-public";
import { StatusDot } from "@/components/ui";
import { Reveal, item, stagger } from "./Reveal";

type Workflow = {
  id: string;
  tagline: string;
  when: string;
  input: string[];
  steps: { title: string; desc: string }[];
  output: string[];
  handoff: string;
  engine: string;
};

/** Cara kerja setiap agent — selaras dengan router & orchestrator di backend (src/agents). */
const WORKFLOWS: Workflow[] = [
  {
    id: "kelly",
    tagline: "Koordinator yang mengubah permintaan menjadi rencana kerja tim.",
    when: "Dipanggil untuk obrolan umum, pertanyaan, dan setiap permintaan membangun proyek utuh (mis. “buatkan toko online”).",
    input: ["Pesan Anda di Chat Workspace", "Riwayat percakapan", "Hasil kerja agent lain"],
    steps: [
      { title: "Memahami kebutuhan", desc: "Membaca pesan dan konteks percakapan, lalu menentukan apakah cukup dijawab langsung atau perlu tim." },
      { title: "Menyusun rencana", desc: "Membuat maksimal 6 langkah kerja (urutan umum Misel → Raka → Bima → Dimas) dengan instruksi spesifik untuk setiap agent." },
      { title: "Mengawasi progres", desc: "Setiap langkah dicatat sebagai task di database dan statusnya di-stream langsung ke layar Anda." },
      { title: "Merangkum hasil", desc: "Setelah tim selesai, Kelly merangkum file yang dibuat, hasil pengujian, dan langkah berikutnya — jujur bila ada yang gagal." },
    ],
    output: ["Balasan percakapan", "Rencana kerja bertahap", "Ringkasan akhir proyek"],
    handoff: "Menyerahkan tiap langkah ke agent yang tepat, lalu menerima kembali hasilnya untuk dirangkum.",
    engine: "OpenRouter (cadangan: Gemini). Jika LLM belum dikonfigurasi, rencana dibuat dengan aturan deterministik.",
  },
  {
    id: "raka",
    tagline: "Menulis kode frontend lengkap yang langsung tersimpan sebagai file proyek.",
    when: "Permintaan tentang HTML, CSS, JavaScript, React, Next.js, komponen, halaman, atau landing page.",
    input: ["Instruksi dari Anda atau Kelly", "Spesifikasi desain dari Misel", "File proyek yang sudah ada"],
    steps: [
      { title: "Membaca konteks", desc: "Memuat file proyek saat ini dan spesifikasi desain agar kode konsisten dengan yang sudah ada." },
      { title: "Merancang struktur", desc: "Menentukan struktur folder, komponen, dan halaman yang dibutuhkan." },
      { title: "Menulis kode utuh", desc: "Menulis isi file lengkap (bukan potongan) dalam blok kode berlabel path, responsif untuk mobile hingga desktop." },
      { title: "Menyimpan file", desc: "Sistem mem-parsing blok kode dan menyimpan setiap file ke proyek — terlihat di File Manager dan bisa diedit." },
    ],
    output: ["File .html/.css/.js/.tsx di proyek", "Penjelasan singkat perubahan"],
    handoff: "Hasilnya diteruskan ke Bima (bila butuh backend) lalu ke Dimas untuk diuji.",
    engine: "Anthropic Claude (cadangan: OpenRouter).",
  },
  {
    id: "liana",
    tagline: "Menemukan akar masalah, memperbaiki, lalu membuktikan perbaikannya.",
    when: "Kata seperti “error”, “bug”, “tidak jalan”, stack trace, screenshot error, upload ZIP proyek, atau saat Dimas menemukan bug.",
    input: ["ZIP proyek / file kode", "Log & pesan error", "Screenshot error", "Laporan bug dari Dimas"],
    steps: [
      { title: "Pemeriksaan otomatis", desc: "Menjalankan pemeriksaan statis nyata pada seluruh file proyek: sintaks, import rusak, referensi file hilang, dan lainnya." },
      { title: "Analisis akar masalah", desc: "Menggabungkan hasil pemeriksaan, log, dan screenshot untuk menemukan penyebab — bukan sekadar gejala." },
      { title: "Menulis perbaikan", desc: "Menulis ulang file yang bermasalah secara utuh dan menjelaskan apa yang diubah serta alasannya." },
      { title: "Pemeriksaan ulang", desc: "Sistem menjalankan pemeriksaan lagi dan melaporkan jumlah error sebelum vs sesudah perbaikan." },
    ],
    output: ["File yang sudah diperbaiki", "Perbandingan error sebelum/sesudah", "ZIP hasil perbaikan"],
    handoff: "Setelah memperbaiki, proyek dikembalikan ke Dimas untuk diuji ulang.",
    engine: "OpenAI (cadangan: OpenRouter).",
  },
  {
    id: "misel",
    tagline: "Merancang tampilan sebelum satu baris kode ditulis.",
    when: "Permintaan desain, UI/UX, layout, palet warna, tipografi, wireframe, atau analisis screenshot tampilan.",
    input: ["Deskripsi produk & target pengguna", "Screenshot / referensi visual", "Brand yang sudah ada"],
    steps: [
      { title: "Memahami pengguna", desc: "Mengidentifikasi tujuan halaman, audiens, dan alur utama yang harus mudah dilalui." },
      { title: "Menyusun sistem desain", desc: "Menentukan palet warna, tipografi, spacing, dan komponen agar tampilan konsisten." },
      { title: "Merancang layout", desc: "Membuat struktur halaman per bagian beserta perilaku responsif dan aksesibilitas." },
      { title: "Menulis spesifikasi", desc: "Menyerahkan spesifikasi detail (dan file desain bila perlu) yang siap diimplementasikan Raka." },
    ],
    output: ["Spesifikasi UI/UX", "Token desain (warna, font, spacing)", "Saran perbaikan tampilan"],
    handoff: "Spesifikasi diteruskan ke Raka untuk dijadikan kode.",
    engine: "Google Gemini (cadangan: OpenRouter).",
  },
  {
    id: "bima",
    tagline: "Membangun server, API, dan database yang aman.",
    when: "Permintaan tentang REST API, endpoint, database PostgreSQL, autentikasi, session, middleware, CRUD, atau upload file.",
    input: ["Instruksi dari Anda atau Kelly", "Kode frontend dari Raka", "Kebutuhan data proyek"],
    steps: [
      { title: "Memodelkan data", desc: "Merancang skema tabel PostgreSQL beserta relasi, index, dan migrasi." },
      { title: "Membangun API", desc: "Menulis route handler REST dengan validasi input, penanganan error, dan kode status yang benar." },
      { title: "Mengamankan", desc: "Menerapkan hashing password, cookie HttpOnly, pengecekan akses, dan rate limiting sesuai kebutuhan." },
      { title: "Menyambungkan frontend", desc: "Menghubungkan halaman buatan Raka ke API dan menyimpan seluruh file backend ke proyek." },
    ],
    output: ["Route API & middleware", "Skema & migrasi database", "Dokumentasi endpoint singkat"],
    handoff: "Hasil backend diteruskan ke Dimas untuk diuji bersama frontend.",
    engine: "Anthropic Claude — memakai API key Claude bersama (ANTHROPIC_API_KEY), tanpa API key khusus.",
  },
  {
    id: "dimas",
    tagline: "Menguji dengan alat sungguhan, bukan sekadar menebak.",
    when: "Permintaan uji/tes/QA/audit, URL website untuk diperiksa, atau otomatis di akhir setiap proyek tim.",
    input: ["File proyek hasil tim", "URL website publik (http/https)"],
    steps: [
      { title: "Tes otomatis nyata", desc: "Untuk proyek: pemeriksaan statis seluruh file. Untuk URL: tes HTTP, header keamanan, struktur HTML, dan link internal." },
      { title: "Menilai hasil", desc: "Menghitung error & peringatan dari hasil tes, lalu memberi verdict PASS atau FAIL." },
      { title: "Menyusun laporan", desc: "Menulis laporan QA yang mudah dipahami berdasarkan data hasil tes — bukan klaim tanpa bukti." },
      { title: "Lapor ke Liana", desc: "Jika FAIL, bug dikirim ke Liana untuk diperbaiki, lalu Dimas menguji ulang hasilnya." },
    ],
    output: ["Laporan QA + verdict PASS/FAIL", "Daftar bug beserta lokasinya"],
    handoff: "Bug diteruskan ke Liana; hasil akhir dilaporkan ke Kelly untuk dirangkum.",
    engine: "Google Gemini (cadangan: Groq). Tes otomatis tetap berjalan tanpa API key.",
  },
];

const FLOW = ["KELLY", "MISEL", "RAKA", "BIMA", "DIMAS", "LIANA"];

export function AgentWorkflows({ statuses }: { statuses: Record<string, string> }) {
  return (
    <section id="cara-kerja" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8">
      <Reveal className="max-w-3xl">
        <p className="font-mono text-xs tracking-[0.2em] text-muted">CARA KERJA PARA AGENT</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Siapa mengerjakan apa — dan bagaimana caranya.</h2>
        <p className="mt-4 text-pretty leading-relaxed text-muted">
          Setiap pesan Anda dianalisis oleh router di server. Permintaan sederhana langsung diberikan ke satu spesialis; permintaan proyek utuh
          dibagi Kelly menjadi rencana kerja. Setiap langkah tercatat sebagai task di database, statusnya tampil langsung di kantor 3D di atas,
          dan semua hasil berupa file proyek nyata yang bisa Anda lihat, edit, dan unduh.
        </p>
      </Reveal>

      {/* Alur kolaborasi */}
      <Reveal className="mt-10 overflow-x-auto rounded-2xl border border-line bg-card p-5">
        <p className="mb-4 font-mono text-[11px] tracking-[0.16em] text-faint">ALUR KOLABORASI PROYEK</p>
        <ol className="flex min-w-max items-center gap-2">
          {FLOW.map((n, i) => (
            <li key={n} className="flex items-center gap-2">
              <span className="rounded-lg border border-line bg-sunken px-3 py-2 font-mono text-xs tracking-wider">
                {n}
                <span className="ml-2 text-faint">
                  {["rencana", "desain", "frontend", "backend", "uji", "perbaiki bila FAIL"][i]}
                </span>
              </span>
              {i < FLOW.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-faint" />}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-relaxed text-muted">Jika Dimas menemukan bug, Liana memperbaiki lalu Dimas menguji ulang. Di akhir, Kelly merangkum seluruh hasil untuk Anda.</p>
      </Reveal>

      <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.05 }} className="mt-8 space-y-4">
        {WORKFLOWS.map((w, idx) => {
          const a = AGENTS_PUBLIC.find((x) => x.id === w.id)!;
          const st = statuses[w.id] ?? "IDLE";
          return (
            <motion.article key={w.id} variants={item} id={`cara-kerja-${w.id}`} className="overflow-hidden rounded-2xl border border-line bg-card">
              <header className="flex flex-col gap-3 border-b border-line p-5 md:flex-row md:items-center md:justify-between md:p-6">
                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs text-faint">0{idx + 1}</span>
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line font-mono text-sm font-semibold" style={{ background: `linear-gradient(135deg, ${a.look.shirt}33, transparent)` }}>{a.name[0]}</div>
                  <div>
                    <h3 className="text-lg font-semibold tracking-wide">{a.name} <span className="ml-1 text-sm font-normal text-muted">· {a.role}</span></h3>
                    <p className="text-sm text-muted">{w.tagline}</p>
                  </div>
                </div>
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[10px] tracking-wider text-muted"><StatusDot status={st} /> {st}</span>
              </header>
              <div className="grid gap-px bg-line lg:grid-cols-[1fr_1.6fr_1fr]">
                <div className="space-y-5 bg-card p-5 md:p-6">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-faint">KAPAN DIPANGGIL</p>
                    <p className="mt-2 text-sm leading-relaxed">{w.when}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-faint">MASUKAN</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-muted">{w.input.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />{x}</li>)}</ul>
                  </div>
                </div>
                <div className="bg-card p-5 md:p-6">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-faint">LANGKAH KERJA</p>
                  <ol className="mt-3 space-y-4">
                    {w.steps.map((s, i) => (
                      <li key={s.title} className="relative flex gap-3">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-sunken font-mono text-[11px]">{i + 1}</span>
                        <div>
                          <p className="text-sm font-medium">{s.title}</p>
                          <p className="mt-0.5 text-sm leading-relaxed text-muted">{s.desc}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="space-y-5 bg-card p-5 md:p-6">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-faint">HASIL</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-muted">{w.output.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />{x}</li>)}</ul>
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-faint"><ArrowDown className="h-3 w-3" /> SERAH TERIMA</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{w.handoff}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-faint">MESIN AI (DEFAULT)</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{w.engine}</p>
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}
      </motion.div>
    </section>
  );
}
