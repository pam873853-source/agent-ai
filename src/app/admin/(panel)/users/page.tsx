"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Search, Trash2, ShieldCheck, Ban, UserCheck } from "lucide-react";
import { api, timeAgo } from "@/lib/client";
import { Badge, Button, Card, Empty, Input, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

type U = { id: string; username: string; email: string; name: string | null; role: "USER" | "ADMIN"; isBlocked: boolean; mustChangePassword: boolean; lastLoginAt: string | null; createdAt: string; tasks: number; activeSessions: number };

export default function UsersAdmin() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<U[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback((query: string) => api<{ users: U[] }>(`/api/admin/users${query ? `?q=${encodeURIComponent(query)}` : ""}`).then((r) => setRows(r.users)).catch((e) => toast.error(e.message)), []);
  useEffect(() => { const t = setTimeout(() => load(q), 250); return () => clearTimeout(t); }, [q, load]);

  async function patch(u: U, body: Partial<Pick<U, "role" | "isBlocked">>, msg: string) {
    setBusy(u.id);
    try { await api(`/api/admin/users/${u.id}`, { method: "PATCH", json: body }); toast.success(msg); load(q); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function del(u: U) {
    if (!confirm(`Hapus pengguna ${u.username}? Semua data miliknya ikut terhapus.`)) return;
    setBusy(u.id);
    try { await api(`/api/admin/users/${u.id}`, { method: "DELETE" }); toast.success("Pengguna dihapus"); load(q); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="User Management" desc="Ubah role, blokir (sesi langsung dicabut), atau hapus pengguna. Semua tindakan tercatat di admin log." />
      <div className="relative mb-4 max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari username atau email" className="pl-9" aria-label="Cari pengguna" /></div>
      <Card className="overflow-hidden">
        {!rows && <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
        {rows?.length === 0 && <Empty title="Tidak ada pengguna" />}
        {!!rows?.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint">{["Pengguna", "Role", "Status", "Tugas", "Sesi", "Login terakhir", ""].map((h, i) => <th key={i} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className="border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-3"><p className="font-medium">{u.username}</p><p className="text-xs text-faint">{u.email}</p></td>
                    <td className="px-4 py-3"><Badge tone={u.role === "ADMIN" ? "warn" : "neutral"}>{u.role}</Badge></td>
                    <td className="px-4 py-3">{u.isBlocked ? <Badge tone="err">DIBLOKIR</Badge> : u.mustChangePassword ? <Badge>WAJIB GANTI SANDI</Badge> : <Badge tone="ok">AKTIF</Badge>}</td>
                    <td className="px-4 py-3 tabular-nums text-muted">{u.tasks}</td>
                    <td className="px-4 py-3 tabular-nums text-muted">{u.activeSessions}</td>
                    <td className="px-4 py-3 text-xs text-muted">{timeAgo(u.lastLoginAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" disabled={busy === u.id} onClick={() => patch(u, { role: u.role === "ADMIN" ? "USER" : "ADMIN" }, "Role diperbarui")}><ShieldCheck className="h-3.5 w-3.5" /> {u.role === "ADMIN" ? "Jadikan USER" : "Jadikan ADMIN"}</Button>
                        <Button size="sm" variant="ghost" disabled={busy === u.id} onClick={() => patch(u, { isBlocked: !u.isBlocked }, u.isBlocked ? "Blokir dibuka" : "Pengguna diblokir & sesi dicabut")}>{u.isBlocked ? <><UserCheck className="h-3.5 w-3.5" /> Buka</> : <><Ban className="h-3.5 w-3.5" /> Blokir</>}</Button>
                        <button disabled={busy === u.id} onClick={() => del(u)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40" aria-label={`Hapus ${u.username}`}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
