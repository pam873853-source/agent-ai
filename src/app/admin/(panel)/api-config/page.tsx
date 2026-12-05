"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plug, CheckCircle2, CircleDashed } from "lucide-react";
import { api, timeAgo } from "@/lib/client";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Badge, Button, Card, CardHeader, Empty, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";
import { connTone } from "@/components/admin/AgentEditor";
import type { AdminAgentsResponse } from "@/components/admin/types";

type Usage = { id: string; agentId: string | null; provider: string; model: string; inputTokens: number; outputTokens: number; latencyMs: number; success: boolean; error: string | null; createdAt: string };

export default function ApiConfig() {
  const [d, setD] = useState<AdminAgentsResponse | null>(null);
  const [errors, setErrors] = useState<Usage[] | null>(null);
  const [testingAll, setTestingAll] = useState(false);
  const load = useCallback(() => {
    api<AdminAgentsResponse>("/api/admin/agents").then(setD).catch((e) => toast.error(e.message));
    api<{ apiErrors: Usage[] }>("/api/admin/logs").then((r) => setErrors(r.apiErrors)).catch(() => setErrors([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function testAll() {
    if (!d) return;
    setTestingAll(true);
    let ok = 0;
    for (const a of d.agents) {
      try {
        const r = await api<{ status: string }>(`/api/admin/agents/${a.agent.id}/test`, { method: "POST" });
        if (r.status === "CONNECTED") ok++;
      } catch {}
    }
    setTestingAll(false);
    toast.message(`Test selesai: ${ok}/${d.agents.length} agent CONNECTED`);
    load();
  }

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="API Configuration" desc="API key hanya diproses di server: dari environment variable atau disimpan terenkripsi AES-256-GCM di database. Key tidak pernah dikirim kembali ke browser." actions={<Button onClick={testAll} loading={testingAll}><Plug className="h-4 w-4" /> Test semua agent</Button>} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Provider (environment)" desc="Atur di .env / Vercel Environment Variables" />
          {!d ? <div className="p-5"><Skeleton className="h-40" /></div> : (
            <ul className="divide-y divide-line/70">
              {Object.entries(d.providers).map(([id, p]) => (
                <li key={id} className="flex items-center gap-3 px-5 py-3">
                  {d.envStatus[id]?.configured ? <CheckCircle2 className="h-4 w-4 text-lime-200" /> : <CircleDashed className="h-4 w-4 text-faint" />}
                  <div className="min-w-0 flex-1"><p className="text-sm">{p.label}</p><p className="font-mono text-[11px] text-faint">{p.env} · default {p.defaultModel}</p></div>
                  <Badge tone={d.envStatus[id]?.configured ? "ok" : "warn"}>{d.envStatus[id]?.configured ? "CONFIGURED" : "NOT CONFIGURED"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Koneksi per agent" action={<Link href="/admin/agents" className="text-xs text-muted hover:text-white">Edit →</Link>} />
          {!d ? <div className="p-5"><Skeleton className="h-40" /></div> : (
            <ul className="divide-y divide-line/70">
              {d.agents.map(({ agent, config }) => (
                <li key={agent.id} className="flex items-center gap-3 px-5 py-3">
                  <AgentAvatar id={agent.id} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{agent.name} <span className="font-mono text-[11px] text-faint">{config.provider}/{config.model}</span></p>
                    <p className="truncate text-[11px] text-faint">key: {config.primaryKeySource ?? "—"}{config.fallbackProvider ? ` · fallback ${config.fallbackProvider} ${config.fallbackConfigured ? "✓" : "✗"}` : ""} · dites {timeAgo(config.lastTestedAt)}</p>
                  </div>
                  {!config.configured ? <Badge tone="warn">NOT CONFIGURED</Badge> : <Badge tone={connTone(config.connectionStatus)}>{config.connectionStatus === "UNKNOWN" ? "BELUM DITES" : config.connectionStatus}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Log error API terbaru" desc="Dari tabel api_usage (success = false)" />
        {errors === null && <div className="p-5"><Skeleton className="h-24" /></div>}
        {errors?.length === 0 && <Empty title="Tidak ada error API" />}
        {!!errors?.length && (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[720px] text-xs">
              <thead className="sticky top-0 bg-card"><tr className="border-b border-line text-left uppercase tracking-wider text-faint">{["Waktu", "Agent", "Provider/model", "Latensi", "Error"].map((h) => <th key={h} className="px-5 py-2.5 font-medium">{h}</th>)}</tr></thead>
              <tbody>{errors.map((e) => <tr key={e.id} className="border-b border-line/60 align-top"><td className="whitespace-nowrap px-5 py-2.5 text-muted">{timeAgo(e.createdAt)}</td><td className="px-5 py-2.5">{e.agentId?.toUpperCase() ?? "-"}</td><td className="px-5 py-2.5 font-mono text-muted">{e.provider}/{e.model}</td><td className="px-5 py-2.5 text-muted">{e.latencyMs} ms</td><td className="px-5 py-2.5 text-red-200">{e.error}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
