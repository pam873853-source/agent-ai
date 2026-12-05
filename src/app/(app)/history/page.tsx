"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { History, RotateCcw, ChevronLeft, ChevronRight, MessageSquare, FolderOpen } from "lucide-react";
import { api, timeAgo } from "@/lib/client";
import { AGENTS_PUBLIC } from "@/config/agent-public";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Badge, Button, Card, Empty, Modal, Progress, Select, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";
import { useRealtime } from "@/components/shell/Realtime";

type T = { id: string; agentId: string; title: string; status: string; progress: number; assignedBy: string | null; error: string | null; provider: string | null; model: string | null; conversationId: string | null; projectId: string | null; attempts: number; createdAt: string; startedAt: string | null; completedAt: string | null };
type Log = { id: string; agentId: string | null; level: string; message: string; createdAt: string };
const TONE: Record<string, "ok" | "err" | "warn" | "neutral"> = { COMPLETED: "ok", FAILED: "err", RUNNING: "warn", QUEUED: "neutral", CANCELLED: "neutral" };

function dur(a: string | null, b: string | null) {
  if (!a || !b) return "-";
  const s = (new Date(b).getTime() - new Date(a).getTime()) / 1000;
  return s < 60 ? `${s.toFixed(1)} dtk` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}d`;
}

export default function HistoryPage() {
  const [status, setStatus] = useState("");
  const [agent, setAgent] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ tasks: T[]; total: number } | null>(null);
  const [detail, setDetail] = useState<{ task: T & { instruction?: string; result?: string | null }; logs: Log[] } | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const { snap } = useRealtime();
  const running = snap?.user?.running?.length ?? 0;

  const load = useCallback(() => {
    const q = new URLSearchParams({ page: String(page) });
    if (status) q.set("status", status);
    if (agent) q.set("agent", agent);
    api<{ tasks: T[]; total: number }>(`/api/tasks?${q}`).then(setData).catch((e) => toast.error(e.message));
  }, [page, status, agent]);
  useEffect(() => { load(); }, [load, running]);

  async function open(id: string) {
    try { setDetail(await api(`/api/tasks/${id}`)); } catch (e) { toast.error((e as Error).message); }
  }
  async function retry(id: string) {
    setRetrying(id);
    toast.info("Menjalankan ulang tugas… (menunggu respons AI)");
    try {
      const r = await api<{ ok: boolean; error?: string }>(`/api/tasks/${id}/retry`, { method: "POST" });
      r.ok ? toast.success("Tugas berhasil dijalankan ulang") : toast.error(r.error || "Tugas gagal lagi");
      load();
    } catch (e) { toast.error((e as Error).message); } finally { setRetrying(null); }
  }
  const pages = data ? Math.max(1, Math.ceil(data.total / 30)) : 1;

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="Task History" desc="Setiap tugas tercatat di database: agent, provider, model, durasi, dan log proses." actions={
        <div className="flex gap-2">
          <Select value={agent} onChange={(e) => { setAgent(e.target.value); setPage(1); }} aria-label="Filter agent"><option value="">Semua agent</option>{AGENTS_PUBLIC.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter status"><option value="">Semua status</option>{["QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
      } />
      <Card className="overflow-hidden">
        {!data && <div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
        {data?.tasks.length === 0 && <Empty icon={<History className="h-5 w-5" />} title="Belum ada tugas" desc="Tugas muncul setelah Anda mengirim pesan ke agent di Chat Workspace." action={<Link href="/workspace" className="inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-black">Mulai chat</Link>} />}
        {!!data?.tasks.length && (
          <ul className="divide-y divide-line/70">
            {data.tasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/[0.02]">
                <AgentAvatar id={t.agentId} size={32} />
                <button onClick={() => open(t.id)} className="min-w-0 flex-1 text-left">
                  <p className="truncate text-sm">{t.title}</p>
                  <p className="truncate text-[11px] text-faint">{t.agentId.toUpperCase()}{t.assignedBy && t.assignedBy !== "user" ? ` · ditugaskan ${t.assignedBy.toUpperCase()}` : ""} · {t.provider ?? "-"}{t.model ? ` / ${t.model}` : ""} · {timeAgo(t.createdAt)}</p>
                </button>
                {t.status === "RUNNING" && <div className="w-24"><Progress value={t.progress} /></div>}
                <span className="hidden font-mono text-[11px] text-faint sm:inline">{dur(t.startedAt, t.completedAt)}</span>
                <Badge tone={TONE[t.status]}>{t.status}</Badge>
                {t.status === "FAILED" && <Button size="sm" onClick={() => retry(t.id)} loading={retrying === t.id}><RotateCcw className="h-3.5 w-3.5" /> Retry</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {data && pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-xs text-muted">
          <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Sebelumnya"><ChevronLeft className="h-4 w-4" /></Button>
          Halaman {page} / {pages}
          <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Berikutnya"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.task.title ?? ""} wide>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[["Agent", detail.task.agentId.toUpperCase()], ["Status", detail.task.status], ["Provider", detail.task.provider ?? "-"], ["Model", detail.task.model ?? "-"], ["Percobaan", String(detail.task.attempts)], ["Durasi", dur(detail.task.startedAt, detail.task.completedAt)], ["Dibuat", timeAgo(detail.task.createdAt)], ["Oleh", detail.task.assignedBy ?? "user"]].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-[#0f0f0f] px-3 py-2"><p className="text-[10px] uppercase tracking-wider text-faint">{k}</p><p className="truncate font-mono text-xs">{v}</p></div>
              ))}
            </div>
            {detail.task.instruction && <div><p className="mb-1 text-xs text-muted">Instruksi</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-[#0b0b0b] p-3 text-xs">{detail.task.instruction}</pre></div>}
            {detail.task.error && <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-200">{detail.task.error}</div>}
            <div>
              <p className="mb-1 text-xs text-muted">Log proses</p>
              <div className="max-h-64 overflow-auto rounded-lg border border-line bg-[#0b0b0b] p-3 font-mono text-[11px] leading-relaxed">
                {detail.logs.length === 0 && <p className="text-faint">Tidak ada log.</p>}
                {detail.logs.map((l) => <p key={l.id} className={l.level === "error" ? "text-red-300" : l.level === "warn" ? "text-amber-200" : "text-neutral-300"}><span className="text-faint">{new Date(l.createdAt).toLocaleTimeString("id-ID")}</span> {l.agentId ? `[${l.agentId.toUpperCase()}] ` : ""}{l.message}</p>)}
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {detail.task.conversationId && <Link href={`/workspace?c=${detail.task.conversationId}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs hover:bg-white/5"><MessageSquare className="h-3.5 w-3.5" /> Buka percakapan</Link>}
              {detail.task.projectId && <Link href={`/projects/${detail.task.projectId}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs hover:bg-white/5"><FolderOpen className="h-3.5 w-3.5" /> Buka proyek</Link>}
              {detail.task.status === "FAILED" && <Button size="sm" onClick={() => { const id = detail.task.id; setDetail(null); retry(id); }}><RotateCcw className="h-3.5 w-3.5" /> Retry</Button>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
