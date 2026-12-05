"use client";

import { useState } from "react";
import { RealtimeProvider } from "./Realtime";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

type U = { username: string; name: string; email: string; role: string };

export function AppShell({ user, initialStatus, children }: { user: U; initialStatus: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <RealtimeProvider role={user.role} initialStatus={initialStatus}>
      <Sidebar isAdmin={user.role === "ADMIN"} open={open} onClose={() => setOpen(false)} />
      <div className="flex min-h-dvh flex-col lg:pl-[264px]">
        <Topbar user={user} onMenu={() => setOpen(true)} />
        <main className="flex-1">{children}</main>
      </div>
    </RealtimeProvider>
  );
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
