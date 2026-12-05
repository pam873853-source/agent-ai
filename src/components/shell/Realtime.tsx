"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type Snapshot = {
  system: { status: string; message: string };
  agents: { id: string; name: string; status: string; activity: string; enabled: boolean; currentTaskId: string | null }[];
  user: { sessionValid: boolean; unread: number; running: { id: string; agentId: string; title: string; status: string; progress: number }[]; latestNotification: { id: string; title: string; body: string; type: string } | null } | null;
};

type Ctx = { snap: Snapshot | null; connected: boolean; role: string };
const RealtimeCtx = createContext<Ctx>({ snap: null, connected: false, role: "USER" });
export const useRealtime = () => useContext(RealtimeCtx);

/** Satu koneksi SSE /api/events untuk seluruh dashboard. */
export function RealtimeProvider({ children, role, initialStatus }: { children: React.ReactNode; role: string; initialStatus: string }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const lastNotif = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("snapshot", (e) => {
      try {
        const s: Snapshot = JSON.parse((e as MessageEvent).data);
        setSnap(s);
        setConnected(true);
        if (s.user && !s.user.sessionValid) {
          window.location.assign("/login?expired=1");
          return;
        }
        const n = s.user?.latestNotification;
        if (lastNotif.current !== undefined && n && n.id !== lastNotif.current) {
          (n.type === "error" ? toast.error : n.type === "success" ? toast.success : toast)(n.title, { description: n.body?.slice(0, 140) });
        }
        lastNotif.current = n?.id ?? null;
      } catch {}
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    // sinkronisasi logout/login antar tab
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("agentai-auth");
      bc.onmessage = (m) => {
        if (m.data === "logout") window.location.assign("/login");
      };
    } catch {}
    return () => {
      es.close();
      bc?.close();
    };
  }, []);

  const status = snap?.system.status ?? initialStatus;
  const blocked = status !== "ONLINE" && role !== "ADMIN";
  return (
    <RealtimeCtx.Provider value={{ snap, connected, role }}>
      {blocked ? <MaintenanceScreen status={status} message={snap?.system.message} /> : children}
    </RealtimeCtx.Provider>
  );
}

export function MaintenanceScreen({ status, message }: { status: string; message?: string }) {
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-bg px-6">
      <div className="grid-bg absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="relative max-w-md text-center">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 font-mono text-[11px] tracking-[0.16em] text-amber-200">
          <span className="h-2 w-2 rounded-full bg-amber-200 pulse-dot" /> SYSTEM {status}
        </p>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">{status === "OFFLINE" ? "Sistem sedang offline" : "Sedang dalam pemeliharaan"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{message || "Silakan kembali beberapa saat lagi."}</p>
        <p className="mt-6 text-xs text-faint">Halaman ini akan terbuka otomatis saat sistem kembali online.</p>
        <a href="/" className="mt-6 inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm hover:border-line-strong">Kembali ke beranda</a>
      </div>
    </div>
  );
}
