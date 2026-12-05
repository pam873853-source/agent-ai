import type { Metadata } from "next";
import { ProsePage } from "@/components/landing/Prose";
import { AGENTS_PUBLIC } from "@/config/agent-public";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <ProsePage eyebrow="ABOUT" title="Tentang AGENT AI">
      <p>AGENT AI — 6 PEKERJA adalah platform multi-agent AI. Setiap pekerja memiliki peran, system prompt, provider, dan model AI sendiri. Orchestrator di server membagi pekerjaan, menyimpan setiap task dan log ke PostgreSQL, serta men-stream proses secara real-time ke browser.</p>
      <h2>Tim</h2>
      <ul>
        {AGENTS_PUBLIC.map((a) => (
          <li key={a.id}><strong>{a.name}</strong> — {a.role}. {a.description}</li>
        ))}
      </ul>
      <h2>Prinsip</h2>
      <ul>
        <li>Status agent hanya berubah ketika backend benar-benar memproses task.</li>
        <li>API key disimpan terenkripsi (AES-256-GCM) di server dan tidak pernah dikirim ke browser.</li>
        <li>Jika provider AI belum dikonfigurasi, sistem menampilkan NOT CONFIGURED — bukan jawaban palsu.</li>
      </ul>
    </ProsePage>
  );
}
