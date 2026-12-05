import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentConfigs } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { loadAgent, providerChain } from "@/agents/registry";
import { streamProvider } from "@/lib/ai-providers";
import { adminLog } from "@/lib/admin";
import { apiUsage } from "@/lib/schema";

/** Test Connection: memanggil provider sungguhan dengan prompt kecil. */
export const POST = handler<{ id: string }>({ auth: "admin", rate: { limit: 20, windowSec: 300 } }, async ({ user, params, ip }) => {
  const loaded = await loadAgent(params.id);
  if (!loaded) throw new HttpError(404, "Agent tidak ditemukan");
  const results: { provider: string; model: string; ok: boolean; latencyMs?: number; reply?: string; error?: string; isFallback: boolean }[] = [];
  for (const c of providerChain(loaded.config)) {
    if (!c.apiKey) {
      results.push({ provider: c.provider, model: c.model, ok: false, error: "NOT CONFIGURED — API key belum diatur", isFallback: c.isFallback });
      continue;
    }
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30_000);
    try {
      let reply = "";
      for await (const ch of streamProvider({ provider: c.provider, model: c.model, apiKey: c.apiKey, baseUrl: c.baseUrl, system: "Connection test.", messages: [{ role: "user", content: "Reply with exactly: OK" }], maxTokens: 512, signal: ctrl.signal })) {
        if (ch.type === "text") reply += ch.text;
      }
      results.push({ provider: c.provider, model: c.model, ok: true, latencyMs: Date.now() - started, reply: reply.slice(0, 80), isFallback: c.isFallback });
      await db.insert(apiUsage).values({ userId: user.id, agentId: params.id, provider: c.provider, model: c.model, latencyMs: Date.now() - started, success: true });
    } catch (e) {
      const msg = ctrl.signal.aborted ? "Timeout 30 dtk" : (e as Error).message;
      results.push({ provider: c.provider, model: c.model, ok: false, latencyMs: Date.now() - started, error: msg.slice(0, 500), isFallback: c.isFallback });
      await db.insert(apiUsage).values({ userId: user.id, agentId: params.id, provider: c.provider, model: c.model, latencyMs: Date.now() - started, success: false, error: msg.slice(0, 1000) });
    } finally {
      clearTimeout(timer);
    }
  }
  const primary = results[0];
  const status = !results.some((r) => !r.error?.startsWith("NOT CONFIGURED")) ? "NOT_CONFIGURED" : primary?.ok || results.some((r) => r.ok) ? "CONNECTED" : "FAILED";
  await db.update(agentConfigs).set({ connectionStatus: status, lastTestedAt: new Date(), lastError: results.find((r) => !r.ok)?.error ?? null }).where(eq(agentConfigs.agentId, params.id));
  await adminLog(user.id, "agent.test", params.id, { status }, ip);
  return json({ status, results });
});
