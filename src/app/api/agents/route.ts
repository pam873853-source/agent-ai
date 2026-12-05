import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentConfigs, agents } from "@/lib/schema";
import { json } from "@/lib/api";
import { providerChain } from "@/agents/registry";
import { ensureBootstrap } from "@/lib/bootstrap";

/** GET /api/agents — info publik 6 agent (tanpa secret). */
export async function GET() {
  try {
    await ensureBootstrap();
    const rows = await db.select({ a: agents, c: agentConfigs }).from(agents).innerJoin(agentConfigs, eq(agentConfigs.agentId, agents.id)).orderBy(asc(agents.order));
    return json({
      agents: rows.map(({ a, c }) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        description: a.description,
        skills: a.skills,
        enabled: a.enabled,
        status: a.status,
        activity: a.activity,
        provider: c.provider,
        model: c.model,
        configured: providerChain(c).some((p) => !!p.apiKey),
        connectionStatus: providerChain(c).some((p) => !!p.apiKey) ? c.connectionStatus : "NOT_CONFIGURED",
      })),
    });
  } catch (e) {
    console.error("[agents]", e);
    return json({ agents: [], error: "Database belum siap" }, 503);
  }
}
