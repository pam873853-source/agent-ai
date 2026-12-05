import type { Metadata } from "next";
import { ProsePage } from "@/components/landing/Prose";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <ProsePage eyebrow="LEGAL" title="Kebijakan Privasi">
      <p>Kami menyimpan data yang diperlukan untuk menjalankan layanan: nama, email, username, hash password (Argon2id), sesi login (hash token), percakapan, file yang Anda upload, proyek, dan log task.</p>
      <h2>Penggunaan data</h2>
      <p>Isi percakapan dan file yang relevan dikirim ke provider AI yang dikonfigurasi admin (misalnya Anthropic, OpenAI, Google Gemini, Groq, atau OpenRouter) semata-mata untuk memproses permintaan Anda.</p>
      <h2>Keamanan</h2>
      <p>Cookie sesi bersifat HttpOnly dan SameSite. API key provider dienkripsi di database. Anda dapat menghapus percakapan, proyek, dan file kapan saja.</p>
      <h2>Penghapusan akun</h2>
      <p>Hubungi administrator untuk menghapus akun beserta seluruh datanya.</p>
    </ProsePage>
  );
}
