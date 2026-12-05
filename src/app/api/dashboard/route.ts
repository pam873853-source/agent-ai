import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentTasks, agents, apiUsage, conversations, projects, taskLogs } from "@/lib/schema";
import { handler, json } from "@/lib/api";
import { loadAllAgents, providerChain } from "@/agents/registry";

/** Statistik dashboard — semua angka diambil dari database. */
export const GET = handler({ auth: "user" }, async ({ user }) => {
  const uid = user.id;
  const count = (q: Promise<{ n: number }[]>) => q.then((r) => r[0]?.n ?? 0);
  const [completed, failed, convs, projs, running, all] = await Promise.all([
    count(db.select({ n: sql<number>`count(*)::int` }).from(agentTasks).where(and(eq(agentTasks.userId, uid), eq(agentTasks.status, "COMPLETED")))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(agentTasks).where(and(eq(agentTasks.userId, uid), eq(agentTasks.status, "FAILED")))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(conversations).where(eq(conversations.userId, uid))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(projects).where(eq(projects.userId, uid))),
    count(db.select({ n: sql<number>`count(*)::int` }).from(agentTasks).where(and(eq(agentTasks.userId, uid), sql`${agentTasks.status} in ('QUEUED','RUNNING')`))),
    loadAllAgents(),
  ]);
  const activeWorkers = (await db.select({ id: agents.id }).from(agents).where(sql`${agents.status} <> 'IDLE'`)).length;
  const recent = await db
    .select({ id: taskLogs.id, agentId: taskLogs.agentId, message: taskLogs.message, level: taskLogs.level, createdAt: taskLogs.createdAt, taskTitle: agentTasks.title })
    .from(taskLogs)
    .innerJoin(agentTasks, eq(agentTasks.id, taskLogs.taskId))
    .where(eq(agentTasks.userId, uid))
    .orderBy(desc(taskLogs.createdAt))
    .limit(12);
  const recentProjects = await db.select().from(projects).where(eq(projects.userId, uid)).orderBy(desc(projects.updatedAt)).limit(5);
  const recentTasks = await db
    .select({ id: agentTasks.id, agentId: agentTasks.agentId, title: agentTasks.title, status: agentTasks.status, progress: agentTasks.progress, createdAt: agentTasks.createdAt })
    .from(agentTasks)
    .where(eq(agentTasks.userId, uid))
    .orderBy(desc(agentTasks.createdAt))
    .limit(8);
  const usage24 = await db
    .select({ provider: apiUsage.provider, n: sql<number>`count(*)::int`, ok: sql<number>`sum(case when ${apiUsage.success} then 1 else 0 end)::int`, latency: sql<number>`coalesce(avg(${apiUsage.latencyMs}),0)::int` })
    .from(apiUsage)
    .where(gte(apiUsage.createdAt, sql`now() - interval '24 hours'`))
    .groupBy(apiUsage.provider);
  return json({
    stats: { totalWorkers: all.length, activeWorkers, completedTasks: completed, failedTasks: failed, conversations: convs, projects: projs, runningTasks: running },
    agents: all.map(({ agent, config }) => ({ id: agent.id, name: agent.name, role: agent.role, status: agent.status, activity: agent.activity, enabled: agent.enabled, provider: config.provider, model: config.model, configured: providerChain(config).some((c) => !!c.apiKey), connectionStatus: config.connectionStatus })),
    recentActivity: recent,
    recentProjects,
    recentTasks,
    providerHealth: usage24,
  });
});
