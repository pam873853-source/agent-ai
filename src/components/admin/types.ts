export type ProviderInfo = { label: string; env: string; models: string[]; defaultModel: string };
export type AdminAgent = {
  agent: { id: string; name: string; role: string; description: string; skills: string[]; enabled: boolean; status: string; activity: string };
  config: {
    agentId: string; provider: string; model: string; apiKeyEnv: string | null; apiKeyLast4: string | null; baseUrl: string | null; temperature: number; maxTokens: number; systemPrompt: string; timeoutMs: number;
    fallbackProvider: string | null; fallbackModel: string | null; connectionStatus: string; lastTestedAt: string | null; lastError: string | null;
    hasAgentKey: boolean; claudeLocked?: boolean; primaryKeySource: string | null; fallbackConfigured: boolean; configured: boolean;
  };
};
export type AdminAgentsResponse = { providers: Record<string, ProviderInfo>; envStatus: Record<string, { env: string; configured: boolean }>; agents: AdminAgent[] };
