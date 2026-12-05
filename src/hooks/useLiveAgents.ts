"use client";

import { useEffect, useMemo, useState } from "react";

export type PublicAgent = {
  id: string; name: string; role: string; description: string; skills: string[]; enabled: boolean;
  status: string; activity: string; provider: string; model: string; configured: boolean; connectionStatus: string;
};
export type SystemState = { status: "ONLINE" | "MAINTENANCE" | "OFFLINE" | string; message: string };
type LiveRow = { id: string; name: string; status: string; activity: string; enabled: boolean };

/**
 * Status agent publik real-time: data awal dari /api/agents, lalu pembaruan
 * dari SSE /api/events (dibaca dari database oleh server).
 */
export function useLiveAgents(enabled = true) {
  const [base, setBase] = useState<PublicAgent[]>([]);
  const [live, setLive] = useState<LiveRow[] | null>(null);
  const [system, setSystem] = useState<SystemState | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch("/api/agents")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) setError(d.error);
        setBase(d.agents ?? []);
        setLoaded(true);
      })
      .catch(() => { setError("Tidak dapat terhubung ke server"); setLoaded(true); });
    const es = new EventSource("/api/events");
    es.addEventListener("snapshot", (e) => {
      try {
        const snap = JSON.parse((e as MessageEvent).data);
        setConnected(true);
        setSystem(snap.system);
        setLive(snap.agents);
      } catch {}
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => {
      cancelled = true;
      es.close();
    };
  }, [enabled]);

  const agents = useMemo(
    () =>
      base.map((a) => {
        const s = live?.find((x) => x.id === a.id);
        return s ? { ...a, status: s.status, activity: s.activity, enabled: s.enabled, name: s.name } : a;
      }),
    [base, live],
  );

  return { agents, system, connected, error, loaded };
}
