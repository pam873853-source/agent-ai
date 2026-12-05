import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentTasks, agents, messages, notifications, taskLogs } from "@/lib/schema";

export type RunEvent =
  | { type: "conversation"; id: string; title: string; projectId: string | null }
  | { type: "status"; agentId: string; state: "thinking" | "reading" | "typing" | "working" | "done" | "error"; label: string }
  | { type: "event"; agentId: string | null; text: string; id?: string }
  | { type: "message_start"; agentId: string; tempId: string }
  | { type: "delta"; tempId: string; text: string }
  | { type: "message_end"; tempId: string; messageId: string; agentId: string; files: string[]; meta?: Record<string, unknown> }
  | { type: "task"; task: { id: string; agentId: string; title: string; status: string; progress: number; error?: string | null } }
  | { type: "project"; projectId: string; name: string }
  | { type: "error"; message: string; agentId?: string }
  | { type: "done" };

export type Emit = (e: RunEvent) => void;

/** Status global agent di DB — selalu diubah oleh proses backend nyata. */
export async function setAgentStatus(agentId: string, status: "IDLE" | "THINKING" | "WORKING" | "ERROR", activity: string, taskId: string | null = null) {
  if (status === "IDLE" || status === "ERROR") {
    // jangan set IDLE jika agent masih punya task RUNNING lain (user lain)
    const others = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(agentTasks)
      .where(and(eq(agentTasks.agentId, agentId), eq(agentTasks.status, "RUNNING"), taskId ? ne(agentTasks.id, taskId) : sql`true`));
    if ((others[0]?.n ?? 0) > 0) return;
  }
  await db.update(agents).set({ status, activity, currentTaskId: status === "IDLE" ? null : taskId, updatedAt: new Date() }).where(eq(agents.id, agentId));
}

export async function logTask(taskId: string, agentId: string | null, message: string, level: "info" | "warn" | "error" = "info") {
  await db.insert(taskLogs).values({ taskId, agentId, message: message.slice(0, 4000), level });
}

/** Pesan event kolaborasi (mis. "Kelly menugaskan Raka...") disimpan ke chat & dipancarkan real-time. */
export async function postEvent(emit: Emit, conversationId: string, agentId: string | null, text: string, meta: Record<string, unknown> = {}) {
  const [m] = await db.insert(messages).values({ conversationId, role: "event", agentId, content: text, meta }).returning({ id: messages.id });
  emit({ type: "event", agentId, text, id: m.id });
}

export async function notify(userId: string, title: string, body = "", type = "info", link?: string) {
  await db.insert(notifications).values({ userId, title, body, type, link });
}

export async function createTask(v: {
  userId: string;
  conversationId: string;
  agentId: string;
  assignedBy: string;
  title: string;
  instruction: string;
  parentTaskId?: string | null;
  projectId?: string | null;
}) {
  const [t] = await db.insert(agentTasks).values({ ...v, status: "QUEUED" }).returning();
  return t;
}

export async function updateTask(id: string, v: Partial<typeof agentTasks.$inferInsert>) {
  const [t] = await db.update(agentTasks).set(v).where(eq(agentTasks.id, id)).returning();
  return t;
}

/** Tandai task yang macet (fungsi serverless terhenti) sebagai FAILED. */
export async function reapStaleTasks() {
  const stale = await db
    .update(agentTasks)
    .set({ status: "FAILED", error: "Task melebihi batas waktu eksekusi (proses server terhenti).", completedAt: new Date() })
    .where(and(eq(agentTasks.status, "RUNNING"), sql`${agentTasks.startedAt} < now() - interval '15 minutes'`))
    .returning({ agentId: agentTasks.agentId });
  for (const s of stale) await setAgentStatus(s.agentId, "IDLE", "");
  await db
    .update(agents)
    .set({ status: "IDLE", activity: "", currentTaskId: null })
    .where(and(ne(agents.status, "IDLE"), sql`not exists (select 1 from agent_tasks t where t.agent_id = ${agents.id} and t.status = 'RUNNING')`, sql`${agents.updatedAt} < now() - interval '2 minutes'`));
}
