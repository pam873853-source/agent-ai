"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Bot, MessagesSquare, FolderKanban, FileArchive, History, BookOpen, Settings, Shield, Users, KeyRound, ScrollText, SlidersHorizontal, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useRealtime } from "./Realtime";

const MAIN = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/workers", label: "AI Workers", icon: Bot },
  { href: "/workspace", label: "Chat Workspace", icon: MessagesSquare },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/files", label: "File Manager", icon: FileArchive },
  { href: "/history", label: "Task History", icon: History },
  { href: "/docs", label: "Documentation", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];
const ADMIN = [
  { href: "/admin", label: "Overview", icon: Shield },
  { href: "/admin/agents", label: "Manage Agents", icon: Bot },
  { href: "/admin/api-config", label: "API Configuration", icon: KeyRound },
  { href: "/admin/users", label: "User Management", icon: Users },
  { href: "/admin/logs", label: "Logs", icon: ScrollText },
  { href: "/admin/system", label: "System Settings", icon: SlidersHorizontal },
];

export function Sidebar({ isAdmin, open, onClose }: { isAdmin: boolean; open: boolean; onClose: () => void }) {
  const path = usePathname();
  const { snap } = useRealtime();
  const active = (href: string) => (href === "/admin" || href === "/dashboard" ? path === href : path === href || path.startsWith(`${href}/`));
  const running = snap?.user?.running.length ?? 0;

  const link = (it: (typeof MAIN)[number]) => (
    <Link
      key={it.href}
      href={it.href}
      onClick={onClose}
      className={`focus-ring group flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${active(it.href) ? "bg-white/[0.07] text-white" : "text-muted hover:bg-white/[0.04] hover:text-white"}`}
      aria-current={active(it.href) ? "page" : undefined}
    >
      <it.icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
      <span className="truncate">{it.label}</span>
      {it.href === "/history" && running > 0 && <span className="ml-auto rounded-full bg-white px-1.5 text-[10px] font-semibold text-black">{running}</span>}
    </Link>
  );

  return (
    <>
      <div className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={onClose} aria-hidden />
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-line bg-sidebar transition-transform duration-300 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`} aria-label="Sidebar">
        <div className="flex h-16 items-center justify-between px-5">
          <Logo href="/dashboard" />
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-white lg:hidden" aria-label="Tutup sidebar"><X className="h-4 w-4" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {MAIN.map(link)}
          {isAdmin && (
            <>
              <p className="px-3 pb-2 pt-6 font-mono text-[10px] tracking-[0.18em] text-faint">ADMIN PANEL</p>
              {ADMIN.map(link)}
            </>
          )}
        </nav>
        <div className="border-t border-line p-4">
          <p className="mb-2.5 font-mono text-[10px] tracking-[0.16em] text-faint">AGENTS</p>
          <div className="grid grid-cols-6 gap-1.5">
            {(snap?.agents ?? []).map((a) => (
              <div key={a.id} title={`${a.name}: ${a.status}`} className={`grid h-7 place-items-center rounded-md border font-mono text-[10px] ${a.status === "IDLE" ? "border-line text-faint" : a.status === "ERROR" ? "border-red-300/40 text-red-300" : "border-white/50 bg-white/10 text-white"}`}>
                {a.name[0]}
              </div>
            ))}
            {!snap && Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-7" />)}
          </div>
        </div>
      </aside>
    </>
  );
}
