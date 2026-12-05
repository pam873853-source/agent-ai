"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button, Label } from "@/components/ui";
import { api, ApiError } from "@/lib/client";
import { PasswordInput, passwordIssues } from "./PasswordInput";
import { FieldError } from "./AuthShell";

export function ChangePasswordForm({ redirectTo }: { redirectTo?: string }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = passwordIssues(next);
    if (!cur) return setError("Masukkan password saat ini");
    if (p.length) return setError(`Password baru harus ${p.join(", ")}`);
    if (next !== confirm) return setError("Konfirmasi password tidak sama");
    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/change-password", { method: "POST", json: { currentPassword: cur, newPassword: next } });
      toast.success("Password berhasil diperbarui. Sesi lain telah dikeluarkan.");
      setCur(""); setNext(""); setConfirm("");
      if (redirectTo) window.location.assign(redirectTo);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="cur">Password saat ini</Label>
        <PasswordInput id="cur" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="new" hint="Min. 8, huruf + angka">Password baru</Label>
        <PasswordInput id="new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="confirm">Konfirmasi password baru</Label>
        <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <FieldError msg={error} />
      <Button type="submit" variant="primary" className="w-full" loading={loading}>Ubah password</Button>
    </form>
  );
}
