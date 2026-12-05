import type { Metadata } from "next";
import { ProsePage } from "@/components/landing/Prose";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <ProsePage eyebrow="LEGAL" title="Syarat & Ketentuan">
      <p>Dengan menggunakan AGENT AI Anda setuju untuk tidak menyalahgunakan layanan, termasuk mengunggah malware, mencoba membobol sistem, atau menggunakan agent untuk aktivitas ilegal.</p>
      <h2>Hasil AI</h2>
      <p>Kode dan konten yang dihasilkan AI dapat mengandung kesalahan. Tinjau dan uji hasil sebelum dipakai di produksi.</p>
      <h2>Ketersediaan</h2>
      <p>Layanan dapat dihentikan sementara untuk pemeliharaan. Administrator berhak memblokir akun yang melanggar ketentuan.</p>
    </ProsePage>
  );
}
