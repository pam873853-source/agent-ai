"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { api, timeAgo } from "@/lib/client";
import { Badge, Button, Card, Empty, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

type AL = { id: string; action: string; target: string | null; details: Record<string, unknown> | null; ip: string | null; createdAt: string; admin: string | null };
type Usage = { id: string; agentId: string | null; provider: string; model: string; inputTokens: number; outputTokens: number; latencyMs: number; success: boolean; error: string | null; createdAt: string };

export default function LogsAdmin() {
  const [tab, setTab] = useState<"admin" | "usage">("admin");
  const [d, setD] = useState<{ adminLogs: AL[]; recentUsage: Usage[] } | null>(null);
  const load = () => { setD(null); api<{ adminLogs: AL[]; recentUsage: Usage[] }>("/api/admin/logs").then(setD).catch((e) => toast.error(e.message)); };
  useEffect(() => { load(); }, []);
  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="Logs" desc="Aktivitas admin dan riwayat panggilan API AI (100 terbaru)." actions={<Button onClick={load}><RefreshCw className="h-4 w-4" /> Muat ulang</Button>} />
      <div className="mb-4 flex w-fit gap-1 rounded-lg border border-line p-0.5">
        {([["admin", "Admin log"], ["usage", "API usage"]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`h-8 rounded-md px-3 text-xs ${tab === k ? "bg-white/10 text-white" : "text-muted hover:text-white"}`}>{l}</button>)}
      </div>
      <Card className="overflow-hidden">
        {!d && <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div>}
        {d && tab === "admin" && (d.adminLogs.length === 0 ? <Empty title="Belum ada log admin" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-xs">
            <thead><tr className="border-b border-line text-left uppercase tracking-wider text-faint">{["Waktu", "Admin", "Aksi", "Target", "Detail", "IP"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{d.adminLogs.map((l) => <tr key={l.id} className="border-b border-line/60 align-top"><td className="whitespace-nowrap px-4 py-2.5 text-muted">{timeAgo(l.createdAt)}</td><td className="px-4 py-2.5">{l.admin ?? "-"}</td><td className="px-4 py-2.5 font-mono">{l.action}</td><td className="max-w-[160px] truncate px-4 py-2.5 font-mono text-muted">{l.target ?? "-"}</td><td className="max-w-[320px] truncate px-4 py-2.5 font-mono text-faint" title={JSON.stringify(l.details)}>{l.details && Object.keys(l.details).length ? JSON.stringify(l.details) : "-"}</td><td className="px-4 py-2.5 text-faint">{l.ip ?? "-"}</td></tr>)}</tbody>
          </table></div>
        ))}
        {d && tab === "usage" && (d.recentUsage.length === 0 ? <Empty title="Belum ada panggilan API" desc="Panggilan tercatat setelah API key diatur dan agent menerima tugas." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-xs">
            <thead><tr className="border-b border-line text-left uppercase tracking-wider text-faint">{["Waktu", "Agent", "Provider/model", "Token in/out", "Latensi", "Status"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{d.recentUsage.map((u) => <tr key={u.id} className="border-b border-line/60"><td className="whitespace-nowrap px-4 py-2.5 text-muted">{timeAgo(u.createdAt)}</td><td className="px-4 py-2.5">{u.agentId?.toUpperCase() ?? "-"}</td><td className="px-4 py-2.5 font-mono text-muted">{u.provider}/{u.model}</td><td className="px-4 py-2.5 tabular-nums">{u.inputTokens} / {u.outputTokens}</td><td className="px-4 py-2.5 text-muted">{u.latencyMs} ms</td><td className="px-4 py-2.5">{u.success ? <Badge tone="ok">OK</Badge> : <Badge tone="err">GAGAL</Badge>}</td></tr>)}</tbody>
          </table></div>
        ))}
      </Card>
    </div>
  );
}
