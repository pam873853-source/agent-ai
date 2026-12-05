"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LogOut, User, KeyRound, ShieldCheck, Palette } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { api, timeAgo } from "@/lib/client";
import { Badge, Button, Card, CardHeader, Input, Label, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";

type U = { id: string; username: string; email: string; name: string | null; role: string; createdAt: string; lastLoginAt: string | null };

export default function SettingsPage() {
  const [user, setUser] = useState<U | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { api<{ user: U }>("/api/auth/me").then((r) => { setUser(r.user); setName(r.user?.name ?? ""); }).catch(() => {}); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api<{ user: U }>("/api/auth/profile", { method: "PATCH", json: { name } });
      setUser(r.user);
      toast.success("Profil diperbarui");
    } catch (err) { toast.error((err as Error).message); } finally { setSaving(false); }
  }
  async function logout(all = false) {
    await api("/api/auth/logout", { method: "POST", json: { all } }).catch(() => {});
    try { new BroadcastChannel("agentai-auth").postMessage("logout"); } catch {}
    window.location.href = "/login";
  }

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <PageHeader title="Settings" desc="Kelola profil, tampilan, kata sandi, dan sesi Anda." />
      <div className="space-y-5">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Palette className="h-4 w-4" /> Tampilan</span>} />
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Pilih mode <b className="font-medium text-fg">Sistem</b> (mengikuti perangkat), <b className="font-medium text-fg">Gelap</b>, atau <b className="font-medium text-fg">Terang</b>.</p>
            <ThemeToggle withLabels />
          </div>
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><User className="h-4 w-4" /> Profil</span>} />
          <div className="p-5">
            {!user ? <Skeleton className="h-32" /> : (
              <form onSubmit={save} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Label>Username</Label><Input value={user.username} disabled /></div>
                  <div><Label>Email</Label><Input value={user.email} disabled /></div>
                </div>
                <div><Label htmlFor="nm">Nama tampilan</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-xs text-muted"><Badge tone={user.role === "ADMIN" ? "warn" : "neutral"}>{user.role}</Badge> Bergabung {timeAgo(user.createdAt)} · login terakhir {timeAgo(user.lastLoginAt)}</p>
                  <Button type="submit" variant="primary" loading={saving} disabled={name === (user.name ?? "")}>Simpan</Button>
                </div>
              </form>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Ganti kata sandi</span>} />
          <div className="p-5"><ChangePasswordForm /></div>
        </Card>
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Sesi & keamanan</span>} />
          <div className="space-y-3 p-5 text-sm text-muted">
            <p>Sesi disimpan di database dan cookie HttpOnly. Kata sandi di-hash dengan Argon2id.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => logout(false)}><LogOut className="h-4 w-4" /> Keluar</Button>
              <Button variant="danger" onClick={() => logout(true)}>Keluar dari semua perangkat</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
