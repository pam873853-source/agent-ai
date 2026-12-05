"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button, Input, Label } from "@/components/ui";
import { api, ApiError } from "@/lib/client";
import { PasswordInput, passwordIssues } from "./PasswordInput";
import { FieldError } from "./AuthShell";

export function RegisterForm() {
  const [f, setF] = useState({ name: "", username: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  function validate() {
    const e: Record<string, string> = {};
    if (f.username.trim().length < 3) e.username = "Username minimal 3 karakter";
    else if (!/^[a-zA-Z0-9_. -]+$/.test(f.username)) e.username = "Hanya huruf, angka, spasi, titik, _ dan -";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Email tidak valid";
    const p = passwordIssues(f.password);
    if (p.length) e.password = `Password harus ${p.join(", ")}`;
    if (f.confirm !== f.password) e.confirm = "Konfirmasi password tidak sama";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await api("/api/auth/register", { method: "POST", json: { name: f.name, username: f.username, email: f.email, password: f.password } });
      toast.success("Akun berhasil dibuat");
      window.location.assign("/dashboard");
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : "Tidak dapat terhubung ke server." });
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="name" hint="Opsional">Nama</Label>
        <Input id="name" autoComplete="name" value={f.name} onChange={up("name")} placeholder="Nama lengkap" />
      </div>
      <div>
        <Label htmlFor="username">Username</Label>
        <Input id="username" autoComplete="username" value={f.username} onChange={up("username")} placeholder="username" />
        <FieldError msg={errors.username} />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" value={f.email} onChange={up("email")} placeholder="nama@email.com" />
        <FieldError msg={errors.email} />
      </div>
      <div>
        <Label htmlFor="password" hint="Min. 8, huruf + angka">Password</Label>
        <PasswordInput id="password" autoComplete="new-password" value={f.password} onChange={up("password")} />
        <FieldError msg={errors.password} />
      </div>
      <div>
        <Label htmlFor="confirm">Konfirmasi password</Label>
        <PasswordInput id="confirm" autoComplete="new-password" value={f.confirm} onChange={up("confirm")} />
        <FieldError msg={errors.confirm} />
      </div>
      <FieldError msg={errors.form} />
      <Button type="submit" variant="primary" className="w-full" loading={loading}>Buat akun</Button>
    </form>
  );
}
