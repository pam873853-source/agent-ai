import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentConfigs, agents, type Agent, type AgentConfig } from "@/lib/schema";
import { decryptSecret } from "@/lib/security/crypto";
import { PROVIDERS, isClaudeLocked, type ProviderId } from "@/config/agents";

export type LoadedAgent = { agent: Agent; config: AgentConfig };

export async function loadAgent(id: string): Promise<LoadedAgent | null> {
  const rows = await db.select({ agent: agents, config: agentConfigs }).from(agents).innerJoin(agentConfigs, eq(agentConfigs.agentId, agents.id)).where(eq(agents.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loadAllAgents() {
  return db.select({ agent: agents, config: agentConfigs }).from(agents).innerJoin(agentConfigs, eq(agentConfigs.agentId, agents.id)).orderBy(asc(agents.order));
}

/**
 * Urutan resolusi API key (server-side saja):
 * 1. Key khusus agent yang disimpan terenkripsi (AES-256-GCM) di database
 * 2. Environment variable yang ditunjuk `apiKeyEnv` (mis. BIMA_API_KEY)
 * 3. Environment variable default provider (mis. ANTHROPIC_API_KEY)
 */
export function resolveApiKey(config: Pick<AgentConfig, "apiKeyEncrypted" | "apiKeyEnv">, provider: string, useAgentKey = true): string | null {
  if (useAgentKey && config.apiKeyEncrypted) {
    try {
      return decryptSecret(config.apiKeyEncrypted);
    } catch {
      /* ENCRYPTION_KEY berubah — abaikan */
    }
  }
  if (useAgentKey && config.apiKeyEnv && process.env[config.apiKeyEnv]) return process.env[config.apiKeyEnv]!;
  const env = PROVIDERS[provider as ProviderId]?.env;
  return (env && process.env[env]) || null;
}

/** Daftar kandidat provider yang bisa dipakai (utama lalu fallback). */
export function providerChain(config: AgentConfig) {
  // BIMA: selalu Anthropic Claude dengan ANTHROPIC_API_KEY bersama (tanpa key khusus agent).
  if (isClaudeLocked(config.agentId)) {
    const model = config.provider === "anthropic" && config.model ? config.model : PROVIDERS.anthropic.defaultModel;
    return [{ provider: "anthropic", model, apiKey: process.env[PROVIDERS.anthropic.env] || null, baseUrl: null as string | null, isFallback: false }];
  }
  const chain: { provider: string; model: string; apiKey: string | null; baseUrl: string | null; isFallback: boolean }[] = [
    { provider: config.provider, model: config.model, apiKey: resolveApiKey(config, config.provider), baseUrl: config.baseUrl, isFallback: false },
  ];
  if (config.fallbackProvider && config.fallbackProvider !== config.provider) {
    const fp = config.fallbackProvider;
    chain.push({
      provider: fp,
      model: config.fallbackModel || PROVIDERS[fp as ProviderId]?.defaultModel || "",
      apiKey: resolveApiKey(config, fp, false),
      baseUrl: null,
      isFallback: true,
    });
  }
  return chain;
}

export function isConfigured(config: AgentConfig) {
  return providerChain(config).some((c) => !!c.apiKey && !!c.model);
}
