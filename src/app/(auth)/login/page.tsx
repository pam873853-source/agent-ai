import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const s = await getSession().catch(() => null);
  if (s) redirect(s.user.mustChangePassword ? "/change-password" : "/dashboard");
  return (
    <AuthShell title="Masuk ke AGENT AI" subtitle="Lanjutkan pekerjaan bersama enam pekerja AI Anda." footer={<>Belum punya akun? <Link href="/register" className="text-white hover:underline">Daftar</Link></>}>
      <LoginForm next={next} />
    </AuthShell>
  );
}
