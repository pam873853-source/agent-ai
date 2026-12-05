"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Input, Label } from "@/components/ui";
import { api, ApiError } from "@/lib/client";
import { PasswordInput } from "./PasswordInput";
import { FieldError } from "./AuthShell";

type LoginRes = { user: { role: string; mustChangePassword: boolean } };

export function LoginForm({ admin, next }: { admin?: boolean; next?: string }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!login.trim() || !password) return setError("Lengkapi username/email dan password.");
    setLoading(true);
    try {
      const r = await api<LoginRes>(`/api/auth/login${admin ? "?scope=admin" : ""}`, { method: "POST", json: { login, password } });
      toast.success("Berhasil masuk");
      try { new BroadcastChannel("agentai-auth").postMessage("login"); } catch {}
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
      const dest = r.user.mustChangePassword ? "/change-password" : admin ? "/admin" : safeNext ?? "/dashboard";
      window.location.assign(dest);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak dapat terhubung ke server.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="login">{admin ? "Username admin" : "Username atau email"}</Label>
        <Input id="login" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} placeholder={admin ? "Username" : "nama@email.com"} autoFocus />
      </div>
      <div>
        <Label htmlFor="password" hint={admin ? undefined : undefined}>Password</Label>
        <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        {!admin && (
          <div className="mt-2 text-right">
            <Link href="/forgot-password" className="text-xs text-muted hover:text-white">Lupa password?</Link>
          </div>
        )}
      </div>
      <FieldError msg={error} />
      <Button type="submit" variant="primary" className="w-full" loading={loading}>{admin ? "Masuk ke Admin Panel" : "Masuk"}</Button>
    </form>
  );
}
