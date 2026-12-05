"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, X, MousePointerClick, Cpu } from "lucide-react";
import { AGENT_PUBLIC_BY_ID } from "@/config/agent-public";
import type { AgentId } from "@/config/agents";
import { useInView, useMediaFlags } from "@/hooks/useMediaFlags";
import type { PublicAgent } from "@/hooks/useLiveAgents";
import { StatusDot } from "@/components/ui";

const OfficeScene = dynamic(() => import("./OfficeScene"), { ssr: false, loading: () => <SceneLoading /> });

function SceneLoading() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-3 text-xs text-muted">
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="h-2 w-2 rounded-[2px] bg-white/70 pulse-dot" style={{ animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
        Memuat kantor 3D…
      </div>
    </div>
  );
}

const STATUS_TEXT: Record<string, string> = { IDLE: "Siap menerima tugas", THINKING: "Sedang berpikir", WORKING: "Sedang bekerja", ERROR: "Terjadi error pada task terakhir" };

export function OfficeExperience({ agents, height = "h-[460px] sm:h-[560px] md:h-[640px]", compact, chatBase = "/workspace?agent=" }: { agents: PublicAgent[]; height?: string; compact?: boolean; chatBase?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, "300px");
  const [mounted, setMounted] = useState(false);
  if (inView && !mounted) setMounted(true);
  const { mobile, reduced } = useMediaFlags();
  const [selected, setSelected] = useState<AgentId | null>(null);
  const live = agents.find((a) => a.id === selected);
  const meta = selected ? AGENT_PUBLIC_BY_ID[selected] : null;

  return (
    <div ref={ref} className={`relative w-full overflow-hidden rounded-2xl border border-line bg-[#0a0a0a] ${height}`}>
      {mounted && (
        <OfficeScene
          agents={agents.map((a) => ({ id: a.id, status: a.status, activity: a.activity, enabled: a.enabled }))}
          selected={selected}
          onSelect={setSelected}
          mobile={mobile}
          reduced={reduced}
          paused={!inView}
          compact={compact}
        />
      )}
      {!mounted && <SceneLoading />}

      <div className="pointer-events-none absolute left-4 top-4 z-[2] flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3 py-1.5 text-[11px] text-muted backdrop-blur">
        <MousePointerClick className="h-3.5 w-3.5" />
        {mobile ? "Ketuk karakter · geser untuk memutar" : "Klik karakter · seret untuk memutar · scroll untuk zoom"}
      </div>

      <AnimatePresence>
        {meta && (
          <motion.aside
            key={meta.id}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="glass absolute inset-x-3 bottom-3 z-10 rounded-2xl border border-white/10 p-4 shadow-2xl sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-[360px] sm:p-5"
            aria-live="polite"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] tracking-[0.18em] text-muted">{meta.role.toUpperCase()}</p>
                <h3 className="mt-1 text-xl font-semibold tracking-tight">{live?.name ?? meta.name}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="focus-ring grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-muted hover:text-white" aria-label="Tutup panel agent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1">
                <StatusDot status={live?.status ?? "IDLE"} />
                {live ? (live.enabled ? (live.status === "WORKING" ? meta.workingLabel : STATUS_TEXT[live.status] ?? live.status) : "Dinonaktifkan admin") : "Menghubungkan…"}
              </span>
              {live && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${live.configured ? "border-white/10 text-muted" : "border-amber-300/30 text-amber-200"}`}>
                  <Cpu className="h-3 w-3" />
                  {live.configured ? `${live.provider} · ${live.model}` : "API NOT CONFIGURED"}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-neutral-300">{meta.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {meta.skills.slice(0, 6).map((s) => (
                <span key={s} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-muted">{s}</span>
              ))}
            </div>
            <Link href={`${chatBase}${meta.id}`} className="focus-ring mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-sm font-medium text-black transition hover:bg-neutral-200">
              <MessageSquare className="h-4 w-4" /> Chat With Agent
            </Link>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
