"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Users, ListChecks, AlertTriangle, Activity, Cpu, Bot, Power } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Card, CardHeader, Empty, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";
import { useRealtime } from "@/components/shell/Realtime";
import { AgentAvatar } from "@/components/AgentAvatar";
import { StatusDot } from "@/components/ui";

type O = {
  stats: { users: number; tasks: number; failedTasks: number; apiRequests: number; inputTokens: number; outputTokens: number; activeAgents: number; systemStatus: string };
  perDay: { day: string; n: number; failed: number }[];
  perProvider: { provider: string; model: string; n: number; inTok: number; outTok: number; failed: number }[];
};
const fmt = (n: number) => new Intl.NumberFormat("id-ID", { notation: n > 99999 ? "compact" : "standard" }).format(n);

export default function AdminOverview() {
  const [d, setD] = useState<O | null>(null);
  const { snap } = useRealtime();
  useEffect(() => { api<O>("/api/admin/overview").then(setD).catch((e) => toast.error(e.message)); }, []);
  const days = (() => {
    const out: { day: string; n: number; failed: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
      out.push(d?.perDay.find((x) => x.day === dt) ?? { day: dt, n: 0, failed: 0 });
    }
    return out;
  })();
  const max = Math.max(1, ...days.map((x) => x.n));
  const status = snap?.system.status ?? d?.stats.systemStatus;
  const cards = d ? [
    { k: "Pengguna", v: d.stats.users, i: Users },
    { k: "Total tugas", v: d.stats.tasks, i: ListChecks },
    { k: "Tugas gagal", v: d.stats.failedTasks, i: AlertTriangle },
    { k: "Request API", v: d.stats.apiRequests, i: Activity },
    { k: "Token (in/out)", v: `${fmt(d.stats.inputTokens)} / ${fmt(d.stats.outputTokens)}`, i: Cpu },
    { k: "Agent aktif", v: `${d.stats.activeAgents} / 6`, i: Bot },
  ] : [];

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="Admin Overview" desc="Ringkasan sistem dari database." actions={
        <Link href="/admin/system" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm hover:bg-white/5"><Power className="h-4 w-4" /> Sistem: <Badge tone={status === "ONLINE" ? "ok" : status === "MAINTENANCE" ? "warn" : "err"}>{status ?? "…"}</Badge></Link>
      } />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {!d && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24" />)}
        {cards.map((c) => (
          <Card key={c.k} className="p-4">
            <c.i className="h-4 w-4 text-muted" />
            <p className="mt-3 text-xl font-semibold tabular-nums">{typeof c.v === "number" ? fmt(c.v) : c.v}</p>
            <p className="text-xs text-muted">{c.k}</p>
          </Card>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Request AI — 14 hari" desc="Abu-abu: sukses · merah: gagal" />
          <div className="flex h-56 items-end gap-1.5 p-5">
            {days.map((x) => (
              <div key={x.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${x.day}: ${x.n} request, ${x.failed} gagal`}>
                <div className="w-full rounded-t bg-red-400/70" style={{ height: `${(x.failed / max) * 100}%` }} />
                <div className="w-full rounded-t bg-neutral-500 transition-colors group-hover:bg-white" style={{ height: `${((x.n - x.failed) / max) * 100}%`, minHeight: x.n ? 2 : 0 }} />
                <span className="mt-1.5 text-center font-mono text-[9px] text-faint">{x.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Status agent (live)" />
          <ul className="divide-y divide-line/70">
            {(snap?.agents ?? []).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                <AgentAvatar id={a.id} size={28} />
                <span className="flex-1 text-sm">{a.name}</span>
                {!a.enabled && <Badge>OFF</Badge>}
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted"><StatusDot status={a.status} />{a.status}</span>
              </li>
            ))}
            {!snap && <li className="p-5"><Skeleton className="h-40" /></li>}
          </ul>
        </Card>
      </div>
      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Penggunaan per provider/model" />
        {d && d.perProvider.length === 0 && <Empty title="Belum ada request AI" desc="Atur API key di API Configuration lalu jalankan Test Connection." />}
        {!!d?.perProvider.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint">{["Provider", "Model", "Request", "Gagal", "Token in", "Token out"].map((h) => <th key={h} className="px-5 py-2.5 font-medium">{h}</th>)}</tr></thead>
              <tbody>{d.perProvider.map((p) => <tr key={p.provider + p.model} className="border-b border-line/60 last:border-0"><td className="px-5 py-2.5">{p.provider}</td><td className="px-5 py-2.5 font-mono text-xs text-muted">{p.model}</td><td className="px-5 py-2.5 tabular-nums">{p.n}</td><td className="px-5 py-2.5 tabular-nums text-red-300">{p.failed}</td><td className="px-5 py-2.5 tabular-nums text-muted">{fmt(p.inTok)}</td><td className="px-5 py-2.5 tabular-nums text-muted">{fmt(p.outTok)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
