import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/landing/Prose";

export const metadata: Metadata = { title: "Documentation" };

export default function Docs() {
  return (
    <ProsePage eyebrow="DOCUMENTATION" title="Dokumentasi">
      <h2>Memulai</h2>
      <ol>
        <li><Link href="/register">Buat akun</Link>, lalu masuk ke Dashboard.</li>
        <li>Buka <Link href="/workspace">Chat Workspace</Link>. Pilih agent tertentu atau biarkan <strong>Auto Agent Mode</strong> aktif.</li>
        <li>Tulis perintah. Lampirkan file bila perlu (ZIP, gambar, kode, log).</li>
        <li>Hasil berupa file otomatis tersimpan sebagai proyek di <Link href="/projects">Projects</Link> dan dapat diunduh sebagai ZIP.</li>
      </ol>
      <h2>Auto Agent Mode</h2>
      <p>Router menganalisis pesan: tugas UI ke Misel → Raka, backend ke Bima, perbaikan bug ke Liana, pengujian ke Dimas, percakapan umum ke Kelly. Untuk proyek lengkap, Kelly menyusun rencana lalu tim bekerja berurutan; Dimas menguji hasil dan, jika ditemukan masalah, Liana memperbaikinya kemudian Dimas menguji ulang.</p>
      <h2>Contoh perintah</h2>
      <ul>
        <li><code>Buat landing page portfolio dengan Next.js dan Tailwind</code></li>
        <li><code>Buat REST API todo dengan validasi Zod dan PostgreSQL</code></li>
        <li><code>Perbaiki bug di proyek ZIP ini</code> (lampirkan ZIP)</li>
        <li><code>Tes website https://contoh.com</code></li>
      </ul>
      <h2>Format file hasil agent</h2>
      <p>Agent menulis file dalam blok kode dengan atribut <code>path</code>, misalnya <code>```tsx path=app/page.tsx</code>. Server mem-parsing blok ini dan menyimpannya ke tabel <code>project_files</code>.</p>
      <h2>Upload & keamanan</h2>
      <ul>
        <li>Batas ukuran upload diatur admin (default 4 MB, sesuai batas body Vercel).</li>
        <li>ZIP diekstrak di memori dengan pembatasan jumlah file, ukuran total, rasio kompresi, dan pencegahan ZIP Slip. File tidak pernah dieksekusi.</li>
      </ul>
      <h2>Pengujian oleh Dimas</h2>
      <p>Dimas menjalankan pemeriksaan statis sungguhan: parsing sintaks JS/TS/JSX, validasi JSON, struktur HTML, keseimbangan kurung CSS, heuristik PHP/Python, dan deteksi secret. Untuk URL publik, Dimas memeriksa status HTTP, waktu respons, header keamanan, meta tag, dan tautan (dengan perlindungan SSRF). Eksekusi kode di sandbox belum tersedia.</p>
      <h2>Status sistem</h2>
      <p>Admin dapat mengubah status ke ONLINE, MAINTENANCE, atau OFFLINE. Selain ONLINE, seluruh API pengguna non-admin ditolak di server (HTTP 503), sementara landing page tetap dapat diakses.</p>
    </ProsePage>
  );
}
