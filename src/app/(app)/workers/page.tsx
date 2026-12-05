"use client";

import Link from "next/link";
import { MessageSquare, ArrowRight } from "lucide-react";
import { AGENTS_PUBLIC } from "@/config/agent-public";
import { useLiveAgents } from "@/hooks/useLiveAgents";
import { useRealtime } from "@/components/shell/Realtime";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Badge, Card, Skeleton, StatusDot } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

const FLOW = [
  ["KELLY", "menerima & membagi tugas"],
  ["MISEL", "merancang UI/UX"],
  ["RAKA / BIMA", "menulis frontend & backend"],
  ["DIMAS", "menguji hasil"],
  ["LIANA", "memperbaiki bug yang ditemukan"],
  ["DIMAS", "menguji ulang"],
];

export default function WorkersPage() {
  const { agents, loaded } = useLiveAgents();
  const { snap } = useRealtime();
  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="AI Workers" desc="Enam agent dengan provider & model yang dikonfigurasi admin. Status diperbarui real-time dari database." />
      <Card className="mb-6 overflow-x-auto p-4">
        <ol className="flex min-w-max items-center gap-2 text-xs">
          {FLOW.map(([n, d], i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="rounded-lg border border-line bg-elevated px-3 py-2"><span className="font-mono font-semibold">{n}</span> <span className="text-muted">{d}</span></span>
              {i < FLOW.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-faint" />}
            </li>
          ))}
        </ol>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AGENTS_PUBLIC.map((meta) => {
          const a = agents.find((x) => x.id === meta.id);
          const live = snap?.agents.find((x) => x.id === meta.id);
          const status = live?.status ?? a?.status ?? "IDLE";
          const enabled = live?.enabled ?? a?.enabled ?? true;
          return (
            <Card key={meta.id} className="flex flex-col p-5 transition-colors hover:border-line-strong">
              <div className="flex items-start gap-3">
                <AgentAvatar id={meta.id} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold tracking-wide">{live?.name ?? meta.name}</h2>
                    {!enabled && <Badge>NONAKTIF</Badge>}
                  </div>
                  <p className="text-xs text-muted">{meta.role}</p>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-neutral-300"><StatusDot status={status} /> {status === "WORKING" ? meta.workingLabel : status}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-neutral-300">{meta.description}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {meta.skills.map((s) => <span key={s} className="rounded-md border border-line px-2 py-0.5 text-[11px] text-muted">{s}</span>)}
              </div>
              <div className="mt-auto space-y-3 pt-5">
                <div className="flex items-center justify-between rounded-lg border border-line bg-[#0f0f0f] px-3 py-2 text-xs">
                  {!loaded ? <Skeleton className="h-4 w-40" /> : a ? (
                    <>
                      <span className="truncate font-mono text-muted">{a.provider} · {a.model}</span>
                      {a.configured ? <Badge tone={a.connectionStatus === "FAILED" ? "err" : a.connectionStatus === "CONNECTED" ? "ok" : "neutral"}>{a.connectionStatus === "UNKNOWN" ? "KEY SET" : a.connectionStatus}</Badge> : <Badge tone="warn">NOT CONFIGURED</Badge>}
                    </>
                  ) : <span className="text-red-300">Tidak dapat memuat konfigurasi</span>}
                </div>
                <Link href={`/workspace?agent=${meta.id}`} className={`focus-ring flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition ${enabled ? "bg-white text-black hover:bg-neutral-200" : "pointer-events-none border border-line text-faint"}`}>
                  <MessageSquare className="h-4 w-4" /> Chat With {live?.name ?? meta.name}
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
