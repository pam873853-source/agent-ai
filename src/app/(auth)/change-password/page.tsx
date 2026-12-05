import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Ganti Password" };

export default async function ChangePasswordPage() {
  const s = await getSession().catch(() => null);
  if (!s) redirect("/login?next=/change-password");
  const forced = s.user.mustChangePassword;
  return (
    <AuthShell
      badge={forced ? "WAJIB · LOGIN PERTAMA" : undefined}
      title="Ganti password"
      subtitle={forced ? "Demi keamanan, Anda wajib mengganti password awal sebelum melanjutkan." : "Perbarui password akun Anda."}
    >
      <ChangePasswordForm redirectTo={s.user.role === "ADMIN" ? "/admin" : "/dashboard"} />
    </AuthShell>
  );
}
