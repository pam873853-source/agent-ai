import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentConfigs, agents } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { AgentUpdateSchema } from "@/lib/validation";
import { adminLog } from "@/lib/admin";
import { loadAgent } from "@/agents/registry";
import { isClaudeLocked } from "@/config/agents";

export const PATCH = handler<{ id: string }>({ auth: "admin" }, async ({ req, user, params, ip }) => {
  const loaded = await loadAgent(params.id);
  if (!loaded) throw new HttpError(404, "Agent tidak ditemukan");
  const b = AgentUpdateSchema.parse(await req.json());
  const agentPatch = Object.fromEntries(Object.entries({ name: b.name, role: b.role, description: b.description, enabled: b.enabled }).filter(([, v]) => v !== undefined));
  const cfgPatch = Object.fromEntries(
    Object.entries({ provider: b.provider, model: b.model, apiKeyEnv: b.apiKeyEnv, baseUrl: b.baseUrl, temperature: b.temperature, maxTokens: b.maxTokens, systemPrompt: b.systemPrompt, timeoutMs: b.timeoutMs, fallbackProvider: b.fallbackProvider, fallbackModel: b.fallbackModel }).filter(([, v]) => v !== undefined),
  );
  if (isClaudeLocked(params.id)) {
    // BIMA dikunci ke Claude: provider, env key, base URL & fallback tidak bisa diubah.
    if (b.provider && b.provider !== "anthropic") throw new HttpError(400, "BIMA hanya memakai Anthropic Claude (ANTHROPIC_API_KEY).");
    Object.assign(cfgPatch, { provider: "anthropic", apiKeyEnv: null, baseUrl: null, fallbackProvider: null, fallbackModel: null });
  }
  if (Object.keys(agentPatch).length) await db.update(agents).set({ ...agentPatch, updatedAt: new Date() }).where(eq(agents.id, params.id));
  if (Object.keys(cfgPatch).length) await db.update(agentConfigs).set({ ...cfgPatch, connectionStatus: "UNKNOWN", updatedAt: new Date() }).where(eq(agentConfigs.agentId, params.id));
  await adminLog(user.id, "agent.update", params.id, { ...agentPatch, ...cfgPatch, systemPrompt: cfgPatch.systemPrompt ? "(diubah)" : undefined }, ip);
  return json({ ok: true });
});
