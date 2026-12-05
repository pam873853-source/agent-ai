"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Menu, Plus, Search, LogOut, Settings, Shield, MessagesSquare, FolderKanban, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { api, timeAgo } from "@/lib/client";
import { useRealtime } from "./Realtime";

type U = { username: string; name: string; email: string; role: string };
type Notif = { id: string; title: string; body: string; type: string; read: boolean; link: string | null; createdAt: string };

function useClickAway(ref: React.RefObject<HTMLElement | null>, fn: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fn(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, fn]);
}

function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<{ convs: { id: string; title: string }[]; projects: { id: string; name: string }[] }>({ convs: [], projects: [] });
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useClickAway(box, () => setOpen(false));
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); setOpen(true); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(async () => {
      try {
        const [c, p] = await Promise.all([
          api<{ conversations: { id: string; title: string }[] }>(`/api/conversations?q=${encodeURIComponent(q)}`),
          api<{ projects: { id: string; name: string }[] }>("/api/projects"),
        ]);
        setRes({ convs: c.conversations.slice(0, 6), projects: p.projects.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())).slice(0, 5) });
      } catch {}
    }, 220);
    return () => clearTimeout(t);
  }, [q]);
  const has = q.trim() && (res.convs.length || res.projects.length);
  return (
    <div ref={box} className="relative hidden w-full max-w-md md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
      <input
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Cari percakapan atau proyek…"
        className="h-9 w-full rounded-lg border border-line bg-sunken pl-9 pr-14 text-sm outline-none placeholder:text-faint focus:border-neutral-500"
        aria-label="Pencarian"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] text-faint">⌘K</kbd>
      {open && q.trim() && (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-line bg-card shadow-2xl">
          {!has && <p className="px-4 py-6 text-center text-xs text-muted">Tidak ada hasil untuk “{q}”.</p>}
          {res.convs.length > 0 && <p className="px-4 pb-1 pt-3 font-mono text-[10px] tracking-widest text-faint">PERCAKAPAN</p>}
          {res.convs.map((c) => (
            <button key={c.id} onClick={() => { setOpen(false); router.push(`/workspace?c=${c.id}`); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-white/5">
              <MessagesSquare className="h-3.5 w-3.5 text-muted" /> <span className="truncate">{c.title}</span>
            </button>
          ))}
          {res.projects.length > 0 && <p className="px-4 pb-1 pt-3 font-mono text-[10px] tracking-widest text-faint">PROYEK</p>}
          {res.projects.map((p) => (
            <button key={p.id} onClick={() => { setOpen(false); router.push(`/projects/${p.id}`); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-white/5">
              <FolderKanban className="h-3.5 w-3.5 text-muted" /> <span className="truncate">{p.name}</span>
            </button>
          ))}
          <div className="h-2" />
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { snap } = useRealtime();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useClickAway(box, () => setOpen(false));
  const unread = snap?.user?.unread ?? 0;
  async function toggle() {
    const o = !open;
    setOpen(o);
    if (o) {
      try { setItems((await api<{ notifications: Notif[] }>("/api/notifications")).notifications); } catch { setItems([]); }
    }
  }
  async function markAll() {
    await api("/api/notifications", { method: "POST", json: {} }).catch(() => {});
    setItems((x) => x?.map((n) => ({ ...n, read: true })) ?? null);
  }
  return (
    <div ref={box} className="relative">
      <button onClick={toggle} className="focus-ring relative grid h-9 w-9 place-items-center rounded-lg border border-line text-muted transition hover:text-white" aria-label={`Notifikasi (${unread} belum dibaca)`}>
        <Bell className="h-4 w-4" />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold text-black">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-line bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifikasi</p>
            <button onClick={markAll} className="inline-flex items-center gap-1 text-xs text-muted hover:text-white"><CheckCheck className="h-3.5 w-3.5" /> Tandai dibaca</button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items === null && <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>}
            {items?.length === 0 && <p className="px-4 py-8 text-center text-xs text-muted">Belum ada notifikasi.</p>}
            {items?.map((n) => {
              const inner = (
                <>
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? "bg-transparent" : n.type === "error" ? "bg-red-300" : "bg-white"}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{n.title}</span>
                    <span className="line-clamp-2 block text-xs text-muted">{n.body}</span>
                    <span className="mt-0.5 block text-[11px] text-faint">{timeAgo(n.createdAt)}</span>
                  </span>
                </>
              );
              return n.link ? (
                <Link key={n.id} href={n.link} onClick={() => setOpen(false)} className="flex gap-3 border-b border-line/60 px-4 py-3 hover:bg-white/[0.03]">{inner}</Link>
              ) : (
                <div key={n.id} className="flex gap-3 border-b border-line/60 px-4 py-3">{inner}</div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function SystemPill() {
  const { snap, connected } = useRealtime();
  const st = snap?.system.status ?? "…";
  const tone = st === "ONLINE" ? "bg-lime-200" : st === "MAINTENANCE" ? "bg-amber-200" : st === "OFFLINE" ? "bg-red-300" : "bg-neutral-500";
  return (
    <div className="hidden items-center gap-2 rounded-lg border border-line px-3 py-1.5 font-mono text-[10px] tracking-[0.14em] text-muted sm:flex" title={connected ? "Terhubung ke stream real-time" : "Menghubungkan ulang…"}>
      <span className={`h-2 w-2 rounded-full ${tone} ${connected ? "pulse-dot" : "opacity-40"}`} /> SYSTEM {st}
    </div>
  );
}

function Profile({ user }: { user: U }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useClickAway(box, () => setOpen(false));
  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", json: {} });
      try { new BroadcastChannel("agentai-auth").postMessage("logout"); } catch {}
      window.location.assign("/login");
    } catch {
      toast.error("Gagal logout");
    }
  }
  const initials = (user.name || user.username).split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="focus-ring grid h-9 w-9 place-items-center rounded-lg border border-line bg-elevated font-mono text-xs font-semibold" aria-label="Menu profil" aria-expanded={open}>{initials}</button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-line bg-card shadow-2xl">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{user.name || user.username}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            {user.role === "ADMIN" && <p className="mt-1.5 inline-flex rounded-full border border-line px-2 font-mono text-[10px] tracking-widest text-muted">ADMIN</p>}
          </div>
          <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-300 hover:bg-white/5"><Settings className="h-4 w-4" /> Settings</Link>
          {user.role === "ADMIN" && <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-300 hover:bg-white/5"><Shield className="h-4 w-4" /> Admin Panel</Link>}
          <button onClick={logout} className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-left text-sm text-red-300 hover:bg-red-500/5"><LogOut className="h-4 w-4" /> Logout</button>
        </div>
      )}
    </div>
  );
}

export function Topbar({ user, onMenu }: { user: U; onMenu: () => void }) {
  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line px-4 md:px-6">
      <button onClick={onMenu} className="focus-ring grid h-9 w-9 place-items-center rounded-lg border border-line lg:hidden" aria-label="Buka menu"><Menu className="h-4 w-4" /></button>
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-2">
        <SystemPill />
        <ThemeToggle className="hidden sm:inline-flex" />
        <Notifications />
        <Link href="/workspace?new=1" className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-medium text-black transition hover:bg-neutral-200">
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New Chat</span>
        </Link>
        <Profile user={user} />
      </div>
    </header>
  );
}
