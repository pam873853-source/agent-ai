import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin Login", robots: { index: false } };

export default async function AdminLoginPage() {
  const s = await getSession().catch(() => null);
  if (s?.user.role === "ADMIN") redirect(s.user.mustChangePassword ? "/change-password" : "/admin");
  return (
    <AuthShell badge="RESTRICTED · ADMIN ONLY" title="Admin Panel" subtitle="Hanya akun dengan role ADMIN yang dapat masuk." footer={<Link href="/login" className="hover:text-white">← Login pengguna</Link>}>
      <LoginForm admin />
    </AuthShell>
  );
}
