import { handler, json } from "@/lib/api";
import { loadAllAgents, providerChain, resolveApiKey } from "@/agents/registry";
import { PROVIDERS, isClaudeLocked, type ProviderId } from "@/config/agents";

/** Konfigurasi agent untuk admin. API key TIDAK pernah dikirim — hanya status & 4 digit terakhir. */
export const GET = handler({ auth: "admin" }, async () => {
  const rows = await loadAllAgents();
  const envStatus = Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, { env: p.env, configured: !!process.env[p.env] }]));
  return json({
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, { label: p.label, env: p.env, models: p.models, defaultModel: p.defaultModel }])),
    envStatus,
    agents: rows.map(({ agent, config }) => {
      const { apiKeyEncrypted, ...safe } = config;
      const chain = providerChain(config);
      return {
        agent,
        config: {
          ...safe,
          hasAgentKey: !isClaudeLocked(config.agentId) && !!apiKeyEncrypted,
          claudeLocked: isClaudeLocked(config.agentId),
          primaryKeySource: isClaudeLocked(config.agentId) ? (process.env.ANTHROPIC_API_KEY ? "env ANTHROPIC_API_KEY (Claude)" : null) : apiKeyEncrypted ? "database (terenkripsi)" : config.apiKeyEnv && process.env[config.apiKeyEnv] ? `env ${config.apiKeyEnv}` : process.env[PROVIDERS[config.provider as ProviderId]?.env] ? `env ${PROVIDERS[config.provider as ProviderId].env}` : null,
          fallbackConfigured: !!(config.fallbackProvider && resolveApiKey(config, config.fallbackProvider, false)),
          configured: chain.some((c) => !!c.apiKey),
        },
      };
    }),
  });
});
