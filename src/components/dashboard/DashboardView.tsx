"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, Activity, CheckCircle2, XCircle, MessagesSquare, FolderKanban, ArrowUpRight, Server } from "lucide-react";
import { api, timeAgo } from "@/lib/client";
import { Badge, Card, CardHeader, Empty, Progress, Skeleton, StatusDot } from "@/components/ui";
import { AgentAvatar } from "@/components/AgentAvatar";
import { useRealtime } from "@/components/shell/Realtime";
import { OfficeExperience } from "@/components/office3d/OfficeExperience";
import { AGENT_PUBLIC_BY_ID } from "@/config/agent-public";
import type { AgentId } from "@/config/agents";
import type { PublicAgent } from "@/hooks/useLiveAgents";

type Dash = {
  stats: { totalWorkers: number; activeWorkers: number; completedTasks: number; failedTasks: number; conversations: number; projects: number; runningTasks: number };
  agents: { id: string; name: string; role: string; status: string; activity: string; enabled: boolean; provider: string; model: string; configured: boolean; connectionStatus: string }[];
  recentActivity: { id: string; agentId: string | null; message: string; level: string; createdAt: string; taskTitle: string }[];
  recentProjects: { id: string; name: string; description: string; source: string; updatedAt: string }[];
  recentTasks: { id: string; agentId: string; title: string; status: string; progress: number; createdAt: string }[];
  providerHealth: { provider: string; n: number; ok: number; latency: number }[];
};

export function DashboardView() {
  const { snap } = useRealtime();
  const [d, setD] = useState<Dash | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => api<Dash>("/api/dashboard").then(setD).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  // muat ulang statistik ketika jumlah task berjalan berubah (event real-time)
  const runningKey = snap?.user?.running.map((r) => r.id + r.status).join(",") ?? "";
  useEffect(() => { if (d) load(); }, [runningKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const agents: PublicAgent[] = useMemo(() => (d?.agents ?? []).map((a) => {
    const live = snap?.agents.find((x) => x.id === a.id);
    const meta = AGENT_PUBLIC_BY_ID[a.id as AgentId];
    return { ...a, description: meta?.description ?? "", skills: meta?.skills ?? [], ...(live ? { status: live.status, activity: live.activity, enabled: live.enabled, name: live.name } : {}) };
  }), [d, snap]);
  const active = agents.filter((a) => a.status !== "IDLE").length;

  const cards = [
    { label: "Total AI Workers", value: d?.stats.totalWorkers, icon: Bot },
    { label: "Active Workers", value: d ? active : undefined, icon: Activity },
    { label: "Completed Tasks", value: d?.stats.completedTasks, icon: CheckCircle2 },
    { label: "Failed Tasks", value: d?.stats.failedTasks, icon: XCircle },
    { label: "Total Conversations", value: d?.stats.conversations, icon: MessagesSquare },
    { label: "Total Projects", value: d?.stats.projects, icon: FolderKanban },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted">Ringkasan tim AI Anda — seluruh angka diambil langsung dari database.</p>
      </div>
      {err && <Card className="border-red-400/30 p-4 text-sm text-red-300">{err}</Card>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <Card key={c.label} className="p-4 transition-colors hover:border-line-strong">
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs">{c.label}</span>
              <c.icon className="h-4 w-4" strokeWidth={1.7} />
            </div>
            {c.value === undefined ? <Skeleton className="mt-3 h-8 w-14" /> : <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{c.value}</p>}
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <CardHeader title="3D Office Preview" desc="Status karakter mengikuti task nyata dari backend." action={<Link href="/workers" className="inline-flex items-center gap-1 text-xs text-muted hover:text-white">AI Workers <ArrowUpRight className="h-3 w-3" /></Link>} />
          <div className="p-3">
            {d ? <OfficeExperience agents={agents} height="h-[380px] md:h-[440px]" compact /> : <Skeleton className="h-[380px] md:h-[440px]" />}
          </div>
        </Card>

        <Card>
          <CardHeader title="Active Workers" desc={`${active} dari ${agents.length || 6} agent sedang memproses task`} />
          <ul className="divide-y divide-line">
            {!d && Array.from({ length: 6 }, (_, i) => <li key={i} className="p-4"><Skeleton className="h-9" /></li>)}
            {agents.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <AgentAvatar id={a.id} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{a.name}</p>
                    {!a.enabled && <Badge>OFF</Badge>}
                  </div>
                  <p className="truncate text-xs text-muted">{a.status === "WORKING" ? AGENT_PUBLIC_BY_ID[a.id as AgentId]?.workingLabel : a.status === "IDLE" ? a.role : a.status}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted"><StatusDot status={a.status} />{a.status}</span>
                  {!a.configured && <span className="font-mono text-[9px] text-amber-200">NOT CONFIGURED</span>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Task Progress" desc="Task terbaru Anda" action={<Link href="/history" className="text-xs text-muted hover:text-white">Semua</Link>} />
          <div className="space-y-4 p-5">
            {!d && <Skeleton className="h-28" />}
            {d && !d.recentTasks.length && <Empty title="Belum ada task" desc="Kirim perintah di Chat Workspace untuk memulai." />}
            {(() => {
              const liveMap = new Map((snap?.user?.running ?? []).map((r) => [r.id, r]));
              return d?.recentTasks.map((t) => {
                const lt = liveMap.get(t.id);
                const status = lt?.status ?? t.status;
                const progress = lt?.progress ?? t.progress;
                return (
                  <div key={t.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><AgentAvatar id={t.agentId} size={20} /><span className="truncate">{t.title}</span></span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-muted"><StatusDot status={status} />{status}</span>
                    </div>
                    <Progress value={status === "COMPLETED" ? 100 : progress} />
                  </div>
                );
              });
            })()}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Activities" desc="Log task dari database" />
          <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
            {!d && <li className="p-5"><Skeleton className="h-28" /></li>}
            {d && !d.recentActivity.length && <li><Empty title="Belum ada aktivitas" /></li>}
            {d?.recentActivity.map((l) => (
              <li key={l.id} className="flex gap-3 px-5 py-3">
                {l.agentId ? <AgentAvatar id={l.agentId} size={24} /> : <div className="h-6 w-6" />}
                <div className="min-w-0">
                  <p className={`text-sm leading-snug ${l.level === "error" ? "text-red-300" : l.level === "warn" ? "text-amber-200" : "text-neutral-200"}`}>{l.message}</p>
                  <p className="mt-0.5 truncate text-[11px] text-faint">{l.taskTitle} · {timeAgo(l.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Recent Projects" action={<Link href="/projects" className="text-xs text-muted hover:text-white">Semua</Link>} />
            <ul className="divide-y divide-line">
              {!d && <li className="p-5"><Skeleton className="h-16" /></li>}
              {d && !d.recentProjects.length && <li><Empty title="Belum ada proyek" desc="Proyek dibuat otomatis saat agent menghasilkan file." /></li>}
              {d?.recentProjects.map((p) => (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/[0.02]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{p.name}</span>
                      <span className="text-[11px] text-faint">{p.source} · {timeAgo(p.updatedAt)}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="AI System Status" desc="Provider & panggilan API 24 jam terakhir" />
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted"><Server className="h-4 w-4" /> Sistem</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs"><StatusDot status={snap?.system.status ?? "…"} />{snap?.system.status ?? "…"}</span>
              </div>
              {agents.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-muted">{a.name} <span className="text-faint">· {a.provider}</span></span>
                  {a.configured ? <Badge tone={a.connectionStatus === "FAILED" ? "err" : a.connectionStatus === "CONNECTED" ? "ok" : "neutral"}>{a.connectionStatus === "UNKNOWN" ? "KEY SET" : a.connectionStatus}</Badge> : <Badge tone="warn">NOT CONFIGURED</Badge>}
                </div>
              ))}
              {d?.providerHealth.length ? (
                <div className="border-t border-line pt-3">
                  {d.providerHealth.map((p) => (
                    <div key={p.provider} className="flex justify-between text-xs text-muted">
                      <span>{p.provider}</span>
                      <span className="font-mono">{p.ok}/{p.n} sukses · {p.latency} ms</span>
                    </div>
                  ))}
                </div>
              ) : d ? <p className="border-t border-line pt-3 text-xs text-faint">Belum ada panggilan API dalam 24 jam terakhir.</p> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
