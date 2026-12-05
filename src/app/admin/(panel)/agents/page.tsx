"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";
import { AgentEditor } from "@/components/admin/AgentEditor";
import type { AdminAgentsResponse } from "@/components/admin/types";

export default function ManageAgents() {
  const [d, setD] = useState<AdminAgentsResponse | null>(null);
  const load = useCallback(() => api<AdminAgentsResponse>("/api/admin/agents").then(setD).catch((e) => toast.error(e.message)), []);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="mx-auto max-w-[1100px] p-4 md:p-6">
      <PageHeader title="Manage Agents" desc="Ubah nama, role, provider, model, temperature, max tokens, timeout, fallback, dan system prompt setiap agent. Perubahan langsung dipakai orchestrator." />
      <div className="space-y-3">
        {!d && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[72px]" />)}
        {d?.agents.map((a) => <AgentEditor key={a.agent.id} data={a} providers={d.providers} onChange={load} />)}
      </div>
    </div>
  );
}
