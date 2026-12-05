import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/settings";

export const metadata: Metadata = { title: "Daftar" };

export default async function RegisterPage() {
  if (await getSession().catch(() => null)) redirect("/dashboard");
  const allowed = await getSetting("allow_registration").catch(() => true);
  return (
    <AuthShell title="Buat akun" subtitle="Bentuk tim AI Anda dalam hitungan detik." footer={<>Sudah punya akun? <Link href="/login" className="text-white hover:underline">Masuk</Link></>}>
      {allowed ? <RegisterForm /> : <p className="rounded-lg border border-line bg-elevated p-4 text-sm text-muted">Pendaftaran akun baru sedang ditutup oleh administrator.</p>}
    </AuthShell>
  );
}
