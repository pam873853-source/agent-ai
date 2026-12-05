"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Power, Wrench, WifiOff, Database, Save } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Button, Card, CardHeader, Input, Label, Skeleton, Textarea } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

type S = { system_status: "ONLINE" | "MAINTENANCE" | "OFFLINE"; maintenance_message: string; allow_registration: boolean; landing_hero_title: string; landing_hero_subtitle: string; max_upload_mb: number; qa_fix_loops: number };
type R = { settings: S; database: { ok: boolean; latencyMs: number; version?: string; size?: string; host: string; tables: { table: string; rows: number }[] }; runtime: { node: string; env: string; storage: string } };

const MODES = [
  { k: "ONLINE", l: "SYSTEM ONLINE", d: "Semua fitur berjalan normal.", i: Power },
  { k: "MAINTENANCE", l: "MAINTENANCE", d: "Pengguna biasa diblokir di backend. Landing page & admin tetap bisa diakses.", i: Wrench },
  { k: "OFFLINE", l: "OFFLINE", d: "Seluruh fitur aplikasi untuk pengguna dinonaktifkan.", i: WifiOff },
] as const;

export default function SystemAdmin() {
  const [d, setD] = useState<R | null>(null);
  const [f, setF] = useState<S | null>(null);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  useEffect(() => { api<R>("/api/admin/system").then((r) => { setD(r); setF(r.settings); }).catch((e) => toast.error(e.message)); }, []);

  async function patch(body: Partial<S>, msg: string) {
    const r = await api<{ settings: S }>("/api/admin/system", { method: "PATCH", json: body });
    setD((x) => (x ? { ...x, settings: r.settings } : x));
    setF(r.settings);
    toast.success(msg);
  }
  async function setMode(k: S["system_status"]) {
    if (!f || k === d?.settings.system_status) return;
    if (k !== "ONLINE" && !confirm(`Ubah status sistem menjadi ${k}? Pengguna non-admin akan langsung diblokir.`)) return;
    setSwitching(k);
    try { await patch({ system_status: k, maintenance_message: f.maintenance_message }, `Status sistem: ${k}`); } catch (e) { toast.error((e as Error).message); } finally { setSwitching(null); }
  }
  async function save() {
    if (!f) return;
    setSaving(true);
    try {
      const { system_status: _s, ...rest } = f;
      void _s;
      await patch({ ...rest, max_upload_mb: Number(rest.max_upload_mb), qa_fix_loops: Number(rest.qa_fix_loops) }, "Pengaturan disimpan");
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  }
  const set = <K extends keyof S>(k: K, v: S[K]) => setF((x) => (x ? { ...x, [k]: v } : x));

  return (
    <div className="mx-auto max-w-[1100px] p-4 md:p-6">
      <PageHeader title="System Settings" desc="Status sistem disimpan di database dan dipaksakan di setiap API route. Perubahan disiarkan real-time ke semua klien." />
      {!d || !f ? <Skeleton className="h-96" /> : (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-3">
            {MODES.map((m) => {
              const active = d.settings.system_status === m.k;
              return (
                <button key={m.k} onClick={() => setMode(m.k)} disabled={!!switching} className={`rounded-xl border p-4 text-left transition-colors ${active ? "border-white/60 bg-white/[0.06]" : "border-line bg-card hover:border-line-strong"}`} aria-pressed={active}>
                  <div className="flex items-center justify-between"><m.i className="h-4 w-4" />{active && <Badge tone={m.k === "ONLINE" ? "ok" : m.k === "MAINTENANCE" ? "warn" : "err"}>AKTIF</Badge>}{switching === m.k && <span className="text-[11px] text-muted">menyimpan…</span>}</div>
                  <p className="mt-3 font-mono text-sm font-semibold tracking-wide">{m.l}</p>
                  <p className="mt-1 text-xs text-muted">{m.d}</p>
                </button>
              );
            })}
          </div>
          <Card>
            <CardHeader title="Pengaturan umum" />
            <div className="space-y-4 p-5">
              <div><Label>Pesan maintenance / offline</Label><Textarea rows={2} value={f.maintenance_message} onChange={(e) => set("maintenance_message", e.target.value)} /></div>
              <div className="grid gap-4 md:grid-cols-2">
                <div><Label>Judul hero landing</Label><Input value={f.landing_hero_title} onChange={(e) => set("landing_hero_title", e.target.value)} /></div>
                <div><Label hint="1–50">Batas upload (MB)</Label><Input type="number" min={1} max={50} value={f.max_upload_mb} onChange={(e) => set("max_upload_mb", Number(e.target.value))} /></div>
                <div className="md:col-span-2"><Label>Subjudul hero landing</Label><Textarea rows={2} value={f.landing_hero_subtitle} onChange={(e) => set("landing_hero_subtitle", e.target.value)} /></div>
                <div><Label hint="0–3">Loop QA Dimas → Liana</Label><Input type="number" min={0} max={3} value={f.qa_fix_loops} onChange={(e) => set("qa_fix_loops", Number(e.target.value))} /></div>
                <div className="flex items-end"><label className="flex h-10 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-white" checked={f.allow_registration} onChange={(e) => set("allow_registration", e.target.checked)} /> Izinkan registrasi pengguna baru</label></div>
              </div>
              <div className="flex justify-end"><Button variant="primary" onClick={save} loading={saving}><Save className="h-4 w-4" /> Simpan</Button></div>
            </div>
          </Card>
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Database className="h-4 w-4" /> Database & runtime</span>} />
            <div className="grid gap-3 p-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
              {[["Host", d.database.host], ["Latensi", `${d.database.latencyMs} ms`], ["Ukuran", d.database.size ?? "-"], ["Node", d.runtime.node], ["Env", d.runtime.env], ["Storage upload", d.runtime.storage], ["PostgreSQL", d.database.version?.split(" ").slice(0, 2).join(" ") ?? "-"]].map(([k, v]) => <div key={k} className="rounded-lg border border-line bg-[#0f0f0f] px-3 py-2"><p className="text-[10px] uppercase tracking-wider text-faint">{k}</p><p className="truncate font-mono">{v}</p></div>)}
            </div>
            <div className="flex flex-wrap gap-1.5 px-5 pb-5">{d.database.tables.map((t) => <span key={t.table} className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-muted">{t.table} · {t.rows}</span>)}</div>
          </Card>
        </div>
      )}
    </div>
  );
}
