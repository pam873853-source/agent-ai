import { desc, gte, sql, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentTasks, agents, apiUsage, users } from "@/lib/schema";
import { handler, json } from "@/lib/api";
import { getAllSettings } from "@/lib/settings";

export const GET = handler({ auth: "admin" }, async () => {
  const n = sql<number>`count(*)::int`;
  const [[u], [t], [f], [r], [a], settings, perDay, perProvider] = await Promise.all([
    db.select({ n }).from(users),
    db.select({ n }).from(agentTasks),
    db.select({ n }).from(agentTasks).where(eq(agentTasks.status, "FAILED")),
    db.select({ n, inTok: sql<number>`coalesce(sum(${apiUsage.inputTokens}),0)::int`, outTok: sql<number>`coalesce(sum(${apiUsage.outputTokens}),0)::int` }).from(apiUsage),
    db.select({ n }).from(agents).where(eq(agents.enabled, true)),
    getAllSettings(),
    db
      .select({ day: sql<string>`to_char(date_trunc('day', ${apiUsage.createdAt}), 'YYYY-MM-DD')`, n, failed: sql<number>`sum(case when ${apiUsage.success} then 0 else 1 end)::int` })
      .from(apiUsage)
      .where(gte(apiUsage.createdAt, sql`now() - interval '14 days'`))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db
      .select({ provider: apiUsage.provider, model: apiUsage.model, n, inTok: sql<number>`coalesce(sum(${apiUsage.inputTokens}),0)::int`, outTok: sql<number>`coalesce(sum(${apiUsage.outputTokens}),0)::int`, failed: sql<number>`sum(case when ${apiUsage.success} then 0 else 1 end)::int` })
      .from(apiUsage)
      .groupBy(apiUsage.provider, apiUsage.model)
      .orderBy(desc(n)),
  ]);
  return json({
    stats: { users: u.n, tasks: t.n, failedTasks: f.n, apiRequests: r.n, inputTokens: r.inTok, outputTokens: r.outTok, activeAgents: a.n, systemStatus: settings.system_status },
    perDay,
    perProvider,
  });
});
