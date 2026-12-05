"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AuthShell, FieldError } from "@/components/auth/AuthShell";
import { PasswordInput, passwordIssues } from "@/components/auth/PasswordInput";
import { Button, Label } from "@/components/ui";
import { api, ApiError } from "@/lib/client";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!token) return <p className="text-sm text-muted">Tautan reset tidak valid. <Link href="/forgot-password" className="text-white underline">Minta tautan baru</Link>.</p>;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = passwordIssues(password);
    if (p.length) return setError(`Password harus ${p.join(", ")}`);
    if (password !== confirm) return setError("Konfirmasi password tidak sama");
    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/reset-password", { method: "POST", json: { token, password } });
      toast.success("Password berhasil diubah. Silakan masuk.");
      window.location.assign("/login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak dapat terhubung ke server.");
      setLoading(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="password" hint="Min. 8, huruf + angka">Password baru</Label>
        <PasswordInput id="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="confirm">Konfirmasi password</Label>
        <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <FieldError msg={error} />
      <Button type="submit" variant="primary" className="w-full" loading={loading}>Simpan password baru</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Reset password" subtitle="Buat password baru untuk akun Anda.">
      <Suspense fallback={<div className="skeleton h-40" />}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
