import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { agentTasks, conversations } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { createTask } from "@/agents/communication";
import { runRaka } from "@/agents/workers/raka";
import { runLiana } from "@/agents/workers/liana";
import { runMisel } from "@/agents/workers/misel";
import { runBima } from "@/agents/workers/bima";
import { runDimas } from "@/agents/workers/dimas";
import { runKellyChat } from "@/agents/workers/kelly";
import type { WorkerInput, WorkerResult } from "@/agents/workers/base";

export const maxDuration = 300;
const RUN: Record<string, (i: WorkerInput) => Promise<WorkerResult>> = { raka: runRaka, liana: runLiana, misel: runMisel, bima: runBima, dimas: runDimas, kelly: runKellyChat };

/** Retry task yang gagal: membuat task baru (riwayat tetap tersimpan) dan menjalankannya. */
export const POST = handler<{ id: string }>({ auth: "user", rate: { limit: 10, windowSec: 300 } }, async ({ user, params }) => {
  if (!z.string().uuid().safeParse(params.id).success) throw new HttpError(404, "Tidak ditemukan");
  const [t] = await db.select().from(agentTasks).where(and(eq(agentTasks.id, params.id), eq(agentTasks.userId, user.id))).limit(1);
  if (!t) throw new HttpError(404, "Task tidak ditemukan");
  if (t.status !== "FAILED") throw new HttpError(400, "Hanya task FAILED yang dapat di-retry.");
  if (!t.conversationId) throw new HttpError(400, "Task tidak terkait percakapan.");
  const [c] = await db.select().from(conversations).where(eq(conversations.id, t.conversationId)).limit(1);
  const nt = await createTask({ userId: user.id, conversationId: t.conversationId, agentId: t.agentId, assignedBy: "retry", parentTaskId: t.id, title: `Retry: ${t.title}`.slice(0, 140), instruction: t.instruction, projectId: c?.projectId });
  const res = await RUN[t.agentId]({
    state: { userId: user.id, conversationId: t.conversationId, conversationTitle: c?.title ?? "Proyek", projectId: c?.projectId ?? null, emit: () => {} },
    task: nt,
    instruction: t.instruction,
  });
  return json({ ok: res.ok, taskId: nt.id, error: res.error });
});
