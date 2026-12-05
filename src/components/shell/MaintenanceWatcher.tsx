"use client";

import { useEffect } from "react";

/** Memuat ulang halaman otomatis ketika status sistem kembali ONLINE. */
export function MaintenanceWatcher({ role }: { role: string }) {
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("snapshot", (e) => {
      try {
        const s = JSON.parse((e as MessageEvent).data);
        if (s.system.status === "ONLINE" || role === "ADMIN") window.location.reload();
      } catch {}
    });
    return () => es.close();
  }, [role]);
  return null;
}
