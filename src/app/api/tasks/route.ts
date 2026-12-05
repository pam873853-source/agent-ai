import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentTasks } from "@/lib/schema";
import { handler, json } from "@/lib/api";

export const GET = handler({ auth: "user" }, async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const agent = sp.get("agent");
  const page = Math.max(1, Number(sp.get("page") ?? 1));
  const conds = [eq(agentTasks.userId, user.id)];
  if (status && ["QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"].includes(status)) conds.push(eq(agentTasks.status, status as "QUEUED"));
  if (agent && /^[a-z]+$/.test(agent)) conds.push(eq(agentTasks.agentId, agent));
  const rows = await db
    .select({ id: agentTasks.id, agentId: agentTasks.agentId, title: agentTasks.title, status: agentTasks.status, progress: agentTasks.progress, assignedBy: agentTasks.assignedBy, error: agentTasks.error, provider: agentTasks.provider, model: agentTasks.model, conversationId: agentTasks.conversationId, projectId: agentTasks.projectId, attempts: agentTasks.attempts, createdAt: agentTasks.createdAt, startedAt: agentTasks.startedAt, completedAt: agentTasks.completedAt })
    .from(agentTasks)
    .where(and(...conds))
    .orderBy(desc(agentTasks.createdAt))
    .limit(30)
    .offset((page - 1) * 30);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(agentTasks).where(and(...conds));
  return json({ tasks: rows, total: n, page });
});
