"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell, FieldError } from "@/components/auth/AuthShell";
import { Button, Input, Label } from "@/components/ui";
import { api, ApiError } from "@/lib/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Email tidak valid");
    setLoading(true);
    try {
      await api("/api/auth/forgot-password", { method: "POST", json: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthShell title="Lupa password" subtitle="Kami akan mengirim tautan reset ke email Anda." footer={<Link href="/login" className="hover:text-white">← Kembali ke login</Link>}>
      {sent ? (
        <div className="rounded-lg border border-line bg-elevated p-4 text-sm leading-relaxed text-neutral-300">
          Jika email tersebut terdaftar, tautan reset password (berlaku 30 menit) telah dikirim. Periksa kotak masuk atau folder spam Anda.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoFocus />
          </div>
          <FieldError msg={error} />
          <Button type="submit" variant="primary" className="w-full" loading={loading}>Kirim tautan reset</Button>
        </form>
      )}
    </AuthShell>
  );
}
