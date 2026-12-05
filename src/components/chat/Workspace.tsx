"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowUp, Paperclip, Plus, Trash2, Square, RefreshCw, Copy, FileCode2, FileArchive, Image as ImageIcon, FileText, X, PanelLeft, Sparkles, FolderOpen, Search, Loader2, AlertTriangle, ChevronDown,
} from "lucide-react";
import { api, ApiError, fmtBytes, timeAgo } from "@/lib/client";
import { AGENTS_PUBLIC, AGENT_PUBLIC_BY_ID } from "@/config/agent-public";
import type { AgentId } from "@/config/agents";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Markdown } from "./Markdown";
import { useRealtime } from "@/components/shell/Realtime";
import { Progress } from "@/components/ui";

type Conv = { id: string; title: string; updatedAt: string; projectId: string | null };
type Att = { id: string; name: string; mime?: string; kind?: string; size?: number };
type Msg = {
  id: string;
  role: "user" | "assistant" | "system" | "event";
  agentId: string | null;
  content: string;
  attachments?: Att[];
  meta?: Record<string, unknown> | null;
  streaming?: boolean;
  createdAt?: string;
};
type AgentState = { state: "thinking" | "reading" | "typing" | "working" | "done" | "error"; label: string; at: number };
type Task = { id: string; agentId: string; title: string; status: string; progress: number; error?: string | null };
type Pending = { key: string; name: string; size: number; progress: number; file?: Att; error?: string };

const MODES = [{ id: "auto", label: "Auto Agent Mode" }, ...AGENTS_PUBLIC.map((a) => ({ id: a.id, label: `${a.name} — ${a.role}` }))];
const STATE_TEXT: Record<AgentState["state"], string> = { thinking: "berpikir", reading: "membaca file", typing: "mengetik", working: "menjalankan task", done: "selesai", error: "error" };

function kindIcon(k?: string) {
  if (k === "zip") return FileArchive;
  if (k === "image") return ImageIcon;
  if (k === "log") return FileText;
  return FileCode2;
}

export function Workspace() {
  const router = useRouter();
  const params = useSearchParams();
  const { snap } = useRealtime();
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [convQ, setConvQ] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<string>("auto");
  const [pending, setPending] = useState<Pending[]>([]);
  const [running, setRunning] = useState(false);
  const [agentStates, setAgentStates] = useState<Record<string, AgentState>>({});
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [drawer, setDrawer] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const deltaBuf = useRef<Record<string, string>>({});
  const rafRef = useRef<number | null>(null);

  // ---------- data ----------
  const loadConvs = useCallback(async (q = "") => {
    try {
      const r = await api<{ conversations: Conv[] }>(`/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setConvs(r.conversations);
    } catch (e) {
      setConvs([]);
      toast.error((e as Error).message);
    }
  }, []);

  const openConv = useCallback(async (id: string) => {
    if (abortRef.current) return toast.message("Tunggu hingga proses saat ini selesai atau hentikan dulu.");
    setActiveId(id);
    setDrawer(false);
    setLoadingMsgs(true);
    setAgentStates({});
    setTasks({});
    try {
      const r = await api<{ conversation: Conv; messages: Msg[] }>(`/api/conversations/${id}`);
      setMsgs(r.messages);
      setProjectId(r.conversation.projectId);
      window.history.replaceState(null, "", `/workspace?c=${id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setActiveId(null);
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  const newChat = useCallback(() => {
    if (abortRef.current) return toast.message("Hentikan proses yang berjalan terlebih dahulu.");
    setActiveId(null);
    setMsgs([]);
    setProjectId(null);
    setAgentStates({});
    setTasks({});
    setDrawer(false);
    window.history.replaceState(null, "", "/workspace");
    setTimeout(() => taRef.current?.focus(), 50);
  }, []);

  useEffect(() => { loadConvs(); }, [loadConvs]);
  useEffect(() => {
    const t = setTimeout(() => loadConvs(convQ), 250);
    return () => clearTimeout(t);
  }, [convQ, loadConvs]);

  // parameter URL: ?agent=, ?c=, ?new=1
  const paramsKey = params.toString();
  useEffect(() => {
    const a = params.get("agent");
    if (a && (a === "auto" || AGENT_PUBLIC_BY_ID[a as AgentId])) setMode(a);
    const c = params.get("c");
    if (c && c !== activeId) openConv(c);
    if (params.get("new")) newChat();
  }, [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- scroll ----------
  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);
  useEffect(() => {
    if (atBottom) scrollToBottom(false);
  }, [msgs, agentStates, atBottom, scrollToBottom]);
  const onScroll = () => {
    const el = scrollRef.current;
    if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  };

  // ---------- upload ----------
  const upload = useCallback((file: File) => {
    const key = `${file.name}-${Date.now()}-${Math.random()}`;
    setPending((p) => [...p, { key, name: file.name, size: file.size, progress: 0 }]);
    const fd = new FormData();
    fd.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && setPending((p) => p.map((x) => (x.key === key ? { ...x, progress: Math.round((e.loaded / e.total) * 100) } : x)));
    xhr.onload = () => {
      let data: { file?: Att & { projectId?: string }; error?: string; report?: { files: number; skipped: number } } = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data.file) {
        setPending((p) => p.map((x) => (x.key === key ? { ...x, progress: 100, file: data.file } : x)));
        if (data.report) toast.success(`ZIP diekstrak aman: ${data.report.files} file${data.report.skipped ? `, ${data.report.skipped} dilewati` : ""}`);
      } else {
        setPending((p) => p.map((x) => (x.key === key ? { ...x, error: data.error || `Upload gagal (${xhr.status})` } : x)));
        toast.error(data.error || "Upload gagal");
      }
    };
    xhr.onerror = () => setPending((p) => p.map((x) => (x.key === key ? { ...x, error: "Koneksi terputus" } : x)));
    xhr.send(fd);
  }, []);
  const onFiles = (list: FileList | null) => {
    if (!list) return;
    Array.from(list).slice(0, 8).forEach(upload);
    if (fileRef.current) fileRef.current.value = "";
  };

  // ---------- streaming ----------
  const flushDeltas = useCallback(() => {
    rafRef.current = null;
    const buf = deltaBuf.current;
    deltaBuf.current = {};
    const ids = Object.keys(buf);
    if (!ids.length) return;
    setMsgs((m) => m.map((x) => (buf[x.id] ? { ...x, content: x.content + buf[x.id] } : x)));
  }, []);

  const handleEvent = useCallback((e: Record<string, unknown> & { type: string }) => {
    switch (e.type) {
      case "conversation": {
        const id = e.id as string;
        setActiveId(id);
        setProjectId((e.projectId as string | null) ?? null);
        window.history.replaceState(null, "", `/workspace?c=${id}`);
        setConvs((c) => {
          const rest = (c ?? []).filter((x) => x.id !== id);
          return [{ id, title: e.title as string, updatedAt: new Date().toISOString(), projectId: (e.projectId as string) ?? null }, ...rest];
        });
        break;
      }
      case "status":
        setAgentStates((s) => ({ ...s, [e.agentId as string]: { state: e.state as AgentState["state"], label: e.label as string, at: Date.now() } }));
        break;
      case "event":
        if (!(e.text as string)) break; // ping keep-alive
        setMsgs((m) => [...m, { id: (e.id as string) ?? `ev-${Date.now()}-${Math.random()}`, role: "event", agentId: (e.agentId as string) ?? null, content: e.text as string }]);
        break;
      case "message_start":
        setMsgs((m) => [...m, { id: e.tempId as string, role: "assistant", agentId: e.agentId as string, content: "", streaming: true }]);
        break;
      case "delta": {
        const id = e.tempId as string;
        deltaBuf.current[id] = (deltaBuf.current[id] ?? "") + (e.text as string);
        if (rafRef.current === null) rafRef.current = requestAnimationFrame(flushDeltas);
        break;
      }
      case "message_end": {
        flushDeltas();
        const meta = { ...((e.meta as Record<string, unknown>) ?? {}), files: e.files };
        setMsgs((m) => m.map((x) => (x.id === e.tempId ? { ...x, id: e.messageId as string, streaming: false, meta } : x)));
        break;
      }
      case "task": {
        const t = e.task as Task;
        setTasks((s) => ({ ...s, [t.id]: t }));
        break;
      }
      case "project":
        setProjectId(e.projectId as string);
        toast.success(`File tersimpan di proyek “${e.name as string}”`, { action: { label: "Buka", onClick: () => router.push(`/projects/${e.projectId as string}`) } });
        break;
      case "error":
        setMsgs((m) => [...m, { id: `err-${Date.now()}`, role: "system", agentId: (e.agentId as string) ?? null, content: e.message as string }]);
        break;
      case "done":
        break;
    }
  }, [flushDeltas, router]);

  const runChat = useCallback(async (payload: { message: string; attachmentIds: string[]; regenerate?: boolean }) => {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRunning(true);
    setAgentStates({});
    setAtBottom(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, agentMode: mode, ...payload }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 503) window.dispatchEvent(new CustomEvent("agentai:maintenance"));
        throw new ApiError(data.error || `HTTP ${res.status}`, res.status);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data:")) continue;
            try { handleEvent(JSON.parse(line.slice(5).trim())); } catch {}
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        toast.message("Streaming dihentikan. Proses di server tetap disimpan ke riwayat bila sudah berjalan.");
      } else {
        toast.error((err as Error).message);
        setMsgs((m) => [...m, { id: `err-${Date.now()}`, role: "system", agentId: null, content: (err as Error).message }]);
      }
    } finally {
      flushDeltas();
      setMsgs((m) => m.map((x) => (x.streaming ? { ...x, streaming: false } : x)));
      abortRef.current = null;
      setRunning(false);
      loadConvs(convQ);
    }
  }, [activeId, mode, handleEvent, flushDeltas, loadConvs, convQ]);

  const send = () => {
    const text = input.trim();
    const ready = pending.filter((p) => p.file);
    if (running) return;
    if (pending.some((p) => !p.file && !p.error)) return toast.message("Tunggu upload selesai.");
    if (!text && !ready.length) return;
    const atts = ready.map((p) => p.file!) as Att[];
    setMsgs((m) => [...m, { id: `u-${Date.now()}`, role: "user", agentId: null, content: text, attachments: atts.map((a) => ({ id: a.id, name: a.name, mime: a.mime ?? "", kind: a.kind })) }]);
    setInput("");
    setPending([]);
    if (taRef.current) taRef.current.style.height = "auto";
    runChat({ message: text, attachmentIds: atts.map((a) => a.id) });
  };

  const regenerate = () => {
    if (running || !activeId) return;
    setMsgs((m) => {
      const lastUser = m.map((x) => x.role).lastIndexOf("user");
      return lastUser >= 0 ? m.slice(0, lastUser + 1) : m;
    });
    runChat({ message: "", attachmentIds: [], regenerate: true });
  };

  const stop = () => abortRef.current?.abort();

  const delConv = async (id: string) => {
    if (!confirm("Hapus percakapan ini beserta seluruh pesannya?")) return;
    try {
      await api(`/api/conversations/${id}`, { method: "DELETE" });
      setConvs((c) => c?.filter((x) => x.id !== id) ?? null);
      if (id === activeId) newChat();
      toast.success("Percakapan dihapus");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  // ---------- derived ----------
  const lastAssistantId = useMemo(() => [...msgs].reverse().find((m) => m.role === "assistant")?.id, [msgs]);
  const liveStates = Object.entries(agentStates).filter(([, s]) => s.state !== "done" || Date.now() - s.at < 4000);
  const taskList = Object.values(tasks);
  const disabledAgents = new Set((snap?.agents ?? []).filter((a) => !a.enabled).map((a) => a.id));

  // ---------- render ----------
  return (
    <div className="flex h-[calc(100dvh-4rem)] overflow-hidden">
      {/* Daftar percakapan */}
      <div className={`fixed inset-0 z-40 bg-black/60 lg:hidden ${drawer ? "" : "hidden"}`} onClick={() => setDrawer(false)} aria-hidden />
      <aside className={`fixed bottom-0 left-0 top-16 z-40 flex w-[280px] flex-col border-r border-line bg-sidebar transition-transform lg:static lg:z-auto lg:w-[260px] lg:translate-x-0 ${drawer ? "translate-x-0" : "-translate-x-full"}`} aria-label="Riwayat percakapan">
        <div className="space-y-2 p-3">
          <button onClick={newChat} className="focus-ring flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line bg-card text-sm hover:border-line-strong"><Plus className="h-4 w-4" /> Percakapan baru</button>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
            <input value={convQ} onChange={(e) => setConvQ(e.target.value)} placeholder="Cari riwayat…" className="h-9 w-full rounded-lg border border-line bg-[#0e0e0e] pl-8 pr-2 text-xs outline-none focus:border-neutral-500" aria-label="Cari percakapan" />
          </div>
        </div>
        <ul className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          {convs === null && Array.from({ length: 6 }, (_, i) => <li key={i} className="skeleton mx-1 my-1 h-9" />)}
          {convs?.length === 0 && <li className="px-3 py-6 text-center text-xs text-faint">{convQ ? "Tidak ditemukan." : "Belum ada percakapan."}</li>}
          {convs?.map((c) => (
            <li key={c.id} className={`group flex items-center rounded-lg ${c.id === activeId ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"}`}>
              <button onClick={() => openConv(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                <span className="block truncate text-[13px]">{c.title}</span>
                <span className="block text-[10px] text-faint">{timeAgo(c.updatedAt)}</span>
              </button>
              <button onClick={() => delConv(c.id)} className="mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-faint opacity-100 hover:bg-red-500/10 hover:text-red-300 lg:opacity-0 lg:group-hover:opacity-100" aria-label={`Hapus ${c.title}`}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Area chat */}
      <section
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files); }}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3 md:px-4">
          <button onClick={() => setDrawer(true)} className="grid h-8 w-8 place-items-center rounded-md border border-line lg:hidden" aria-label="Buka riwayat"><PanelLeft className="h-4 w-4" /></button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{convs?.find((c) => c.id === activeId)?.title ?? "Percakapan baru"}</p>
          {projectId && (
            <Link href={`/projects/${projectId}`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-muted hover:text-white"><FolderOpen className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Proyek</span></Link>
          )}
        </div>

        <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-3 py-6 md:px-6">
            {loadingMsgs && <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-20" />)}</div>}
            {!loadingMsgs && msgs.length === 0 && <EmptyState mode={mode} onPick={(t) => { setInput(t); taRef.current?.focus(); }} />}
            <div className="space-y-5">
              {msgs.map((m) => (
                <MessageView key={m.id} m={m} isLast={m.id === lastAssistantId} running={running} onRegenerate={regenerate} />
              ))}
            </div>
            {running && liveStates.length === 0 && (
              <div className="mt-5 flex items-center gap-2 text-xs text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Menghubungi server…</div>
            )}
          </div>
        </div>

        {!atBottom && (
          <button onClick={() => { setAtBottom(true); scrollToBottom(); }} className="absolute bottom-40 left-1/2 z-10 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full border border-line bg-card shadow-lg" aria-label="Gulir ke bawah"><ChevronDown className="h-4 w-4" /></button>
        )}

        {/* indikator status nyata dari backend */}
        {liveStates.length > 0 && (
          <div className="mx-auto flex w-full max-w-3xl flex-wrap gap-1.5 px-3 pb-2 md:px-6" aria-live="polite">
            {liveStates.map(([id, s]) => (
              <span key={id} className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] ${s.state === "error" ? "border-red-300/30 text-red-300" : s.state === "done" ? "border-line text-faint" : "border-white/20 text-neutral-200"}`}>
                <AgentAvatar id={id} size={16} className="rounded" />
                <span className="font-mono">{AGENT_PUBLIC_BY_ID[id as AgentId]?.name ?? id}</span>
                <span className="text-muted">{s.label || STATE_TEXT[s.state]}</span>
                {!["done", "error"].includes(s.state) && <span className="typing-dots"><span /><span /><span /></span>}
              </span>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="shrink-0 border-t border-line bg-bg/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:px-6">
          <div className="mx-auto max-w-3xl">
            {pending.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {pending.map((p) => {
                  const Icon = kindIcon(p.file?.kind);
                  return (
                    <div key={p.key} className={`relative flex max-w-[240px] items-center gap-2 overflow-hidden rounded-lg border px-2.5 py-1.5 text-xs ${p.error ? "border-red-300/40 text-red-300" : "border-line bg-card"}`}>
                      {p.error ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : p.file ? <Icon className="h-3.5 w-3.5 shrink-0 text-muted" /> : <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
                      <span className="truncate">{p.name}</span>
                      <span className="shrink-0 text-faint">{p.error ? "gagal" : p.file ? fmtBytes(p.size) : `${p.progress}%`}</span>
                      <button onClick={() => setPending((x) => x.filter((y) => y.key !== p.key))} className="shrink-0 text-faint hover:text-white" aria-label={`Hapus ${p.name}`}><X className="h-3.5 w-3.5" /></button>
                      {!p.file && !p.error && <span className="absolute bottom-0 left-0 h-0.5 bg-white transition-all" style={{ width: `${p.progress}%` }} />}
                    </div>
                  );
                })}
              </div>
            )}
            <div className={`rounded-2xl border bg-card transition-colors focus-within:border-neutral-500 ${dragging ? "border-white" : "border-line"}`}>
              <textarea
                ref={taRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 220)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder={dragging ? "Lepaskan file untuk mengunggah…" : mode === "auto" ? "Tulis perintah untuk tim AI… (Shift+Enter untuk baris baru)" : `Tulis pesan untuk ${AGENT_PUBLIC_BY_ID[mode as AgentId]?.name}…`}
                className="block max-h-[220px] min-h-[52px] w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] outline-none placeholder:text-faint"
                aria-label="Pesan"
              />
              <div className="flex items-center gap-2 px-2.5 pb-2.5 pt-1">
                <input ref={fileRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} accept=".zip,image/png,image/jpeg,image/webp,image/gif,.js,.jsx,.ts,.tsx,.py,.php,.html,.htm,.css,.scss,.json,.md,.txt,.log,.sql,.yml,.yaml,.env.example,.vue,.svelte,.java,.go,.rb,.rs,.c,.cpp,.cs,.kt,.sh" />
                <button onClick={() => fileRef.current?.click()} className="focus-ring grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-white" aria-label="Lampirkan file" title="Lampirkan ZIP, gambar, kode, atau log"><Paperclip className="h-4 w-4" /></button>
                <div className="relative min-w-0">
                  <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 max-w-[200px] appearance-none truncate rounded-lg border border-line bg-[#0e0e0e] pl-3 pr-7 text-xs outline-none sm:max-w-[260px]" aria-label="Pilih agent">
                    {MODES.map((m) => (
                      <option key={m.id} value={m.id} disabled={disabledAgents.has(m.id)}>{m.label}{disabledAgents.has(m.id) ? " (nonaktif)" : ""}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
                </div>
                <div className="ml-auto">
                  {running ? (
                    <button onClick={stop} className="focus-ring grid h-9 w-9 place-items-center rounded-lg border border-line bg-elevated hover:border-line-strong" aria-label="Hentikan streaming"><Square className="h-3.5 w-3.5 fill-current" /></button>
                  ) : (
                    <button onClick={send} disabled={!input.trim() && !pending.some((p) => p.file)} className="focus-ring grid h-9 w-9 place-items-center rounded-lg bg-white text-black transition hover:bg-neutral-200 disabled:opacity-30" aria-label="Kirim pesan"><ArrowUp className="h-4 w-4" /></button>
                  )}
                </div>
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-faint">Hasil AI dapat keliru. Status agent ditampilkan berdasarkan proses nyata di server.</p>
          </div>
        </div>
      </section>

      {/* Panel aktivitas tim */}
      <aside className="hidden w-[300px] shrink-0 flex-col border-l border-line bg-sidebar xl:flex" aria-label="Aktivitas tim">
        <div className="border-b border-line px-4 py-3">
          <p className="text-sm font-semibold">Aktivitas Tim</p>
          <p className="text-xs text-muted">Task & status dari backend</p>
        </div>
        <div className="space-y-2 border-b border-line p-4">
          {AGENTS_PUBLIC.map((a) => {
            const live = snap?.agents.find((x) => x.id === a.id);
            const local = agentStates[a.id];
            return (
              <div key={a.id} className="flex items-center gap-2.5">
                <AgentAvatar id={a.id} size={26} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">{live?.name ?? a.name}</p>
                  <p className="truncate text-[11px] text-faint">{local && !["done"].includes(local.state) ? local.label || STATE_TEXT[local.state] : live?.status === "WORKING" ? a.workingLabel : live?.enabled === false ? "Nonaktif" : (live?.status ?? "IDLE")}</p>
                </div>
                <span className={`h-2 w-2 rounded-full ${live?.status === "WORKING" ? "bg-lime-200 pulse-dot" : live?.status === "THINKING" ? "bg-amber-200 pulse-dot" : live?.status === "ERROR" ? "bg-red-300" : "bg-neutral-600"}`} />
              </div>
            );
          })}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-3 font-mono text-[10px] tracking-widest text-faint">TASK PERCAKAPAN INI</p>
          {taskList.length === 0 && <p className="text-xs text-faint">Task akan muncul di sini saat agent bekerja.</p>}
          <div className="space-y-3">
            {taskList.map((t) => (
              <div key={t.id} className="rounded-lg border border-line bg-card p-3">
                <div className="flex items-center gap-2">
                  <AgentAvatar id={t.agentId} size={18} className="rounded" />
                  <p className="min-w-0 flex-1 truncate text-xs">{t.title}</p>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted">
                  <span className={t.status === "FAILED" ? "text-red-300" : t.status === "COMPLETED" ? "text-lime-200" : ""}>{t.status}</span>
                  <span>{t.progress}%</span>
                </div>
                <Progress value={t.status === "COMPLETED" ? 100 : t.progress} className="mt-1.5" />
                {t.error && <p className="mt-2 line-clamp-3 text-[11px] text-red-300">{t.error}</p>}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

function EmptyState({ mode, onPick }: { mode: string; onPick: (t: string) => void }) {
  const agent = AGENT_PUBLIC_BY_ID[mode as AgentId];
  const examples = [
    "Buat landing page portfolio responsif dengan Next.js dan Tailwind",
    "Buat REST API todo dengan Route Handlers, Zod, dan PostgreSQL",
    "Perbaiki bug di proyek ZIP yang saya lampirkan",
    "Tes website https://example.com dan laporkan masalahnya",
  ];
  return (
    <div className="flex flex-col items-center py-10 text-center md:py-16">
      {agent ? <AgentAvatar id={agent.id} size={56} /> : <div className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-card"><Sparkles className="h-6 w-6" /></div>}
      <h2 className="mt-5 text-xl font-semibold tracking-tight">{agent ? `Chat dengan ${agent.name}` : "Apa yang ingin dikerjakan tim hari ini?"}</h2>
      <p className="mt-2 max-w-md text-sm text-muted">{agent ? agent.description : "Auto Agent Mode akan memilih agent yang tepat. Kelly mengoordinasikan tim untuk tugas yang lebih besar."}</p>
      <div className="mt-8 grid w-full gap-2 sm:grid-cols-2">
        {examples.map((t) => (
          <button key={t} onClick={() => onPick(t)} className="rounded-xl border border-line bg-card p-3.5 text-left text-sm text-neutral-300 transition hover:border-line-strong hover:text-white">{t}</button>
        ))}
      </div>
    </div>
  );
}

function MessageView({ m, isLast, running, onRegenerate }: { m: Msg; isLast: boolean; running: boolean; onRegenerate: () => void }) {
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] space-y-2">
          {m.attachments && m.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5">
              {m.attachments.map((a) => {
                const Icon = kindIcon(a.kind ?? (a.mime?.startsWith("image/") ? "image" : a.name.endsWith(".zip") ? "zip" : "code"));
                return <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-2 py-1 text-[11px] text-muted"><Icon className="h-3.5 w-3.5" />{a.name}</span>;
              })}
            </div>
          )}
          {m.content && <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-[15px] leading-relaxed text-black">{m.content}</div>}
        </div>
      </div>
    );
  }
  if (m.role === "event") {
    return (
      <div className="flex items-center justify-center gap-2 px-4 text-center">
        <span className="h-px max-w-12 flex-1 bg-line" />
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
          {m.agentId && <AgentAvatar id={m.agentId} size={16} className="rounded" />}
          {m.content}
        </span>
        <span className="h-px max-w-12 flex-1 bg-line" />
      </div>
    );
  }
  if (m.role === "system") {
    return (
      <div className="flex gap-3 rounded-xl border border-red-300/25 bg-red-400/5 p-3.5 text-sm text-red-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 whitespace-pre-wrap break-words">{m.content}</div>
      </div>
    );
  }
  const agent = AGENT_PUBLIC_BY_ID[m.agentId as AgentId];
  const meta = (m.meta ?? {}) as { provider?: string; model?: string; fallback?: boolean; files?: string[]; projectId?: string; error?: string; notConfigured?: boolean };
  const files = (meta.files ?? []) as string[];
  return (
    <div className="group flex gap-3">
      <AgentAvatar id={m.agentId ?? ""} size={32} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold">{agent?.name ?? "AGENT"}</span>
          <span className="text-xs text-faint">{agent?.role}</span>
          {meta.provider && <span className="rounded border border-line px-1.5 font-mono text-[10px] text-muted">{meta.provider} · {meta.model}</span>}
          {meta.fallback && <span className="rounded border border-amber-300/30 px-1.5 font-mono text-[10px] text-amber-200">fallback</span>}
        </div>
        {m.content ? <Markdown content={m.content} /> : m.streaming ? <span className="typing-dots inline-block py-2"><span /><span /><span /></span> : null}
        {m.streaming && m.content && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-white align-middle" />}
        {files.length > 0 && (
          <div className="mt-3 rounded-xl border border-line bg-card p-3">
            <p className="mb-2 font-mono text-[10px] tracking-widest text-faint">{files.length} FILE DISIMPAN KE PROYEK</p>
            <div className="flex flex-wrap gap-1.5">
              {files.slice(0, 12).map((f) => <span key={f} className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-muted">{f}</span>)}
              {files.length > 12 && <span className="text-[11px] text-faint">+{files.length - 12} lainnya</span>}
            </div>
            {meta.projectId && <Link href={`/projects/${meta.projectId}`} className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-white hover:underline"><FolderOpen className="h-3.5 w-3.5" /> Buka di File Manager</Link>}
          </div>
        )}
        {!m.streaming && (
          <div className="mt-1.5 flex gap-1 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
            <button onClick={() => navigator.clipboard.writeText(m.content).then(() => toast.success("Disalin"))} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] text-muted hover:bg-white/5 hover:text-white"><Copy className="h-3 w-3" /> Salin</button>
            {isLast && !running && <button onClick={onRegenerate} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] text-muted hover:bg-white/5 hover:text-white"><RefreshCw className="h-3 w-3" /> Regenerate</button>}
          </div>
        )}
      </div>
    </div>
  );
}
