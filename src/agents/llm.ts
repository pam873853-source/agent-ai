import "server-only";
import { db } from "@/lib/db";
import { agentConfigs, apiUsage } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { streamProvider, ProviderError, type ChatMessage } from "@/lib/ai-providers";
import { providerChain, type LoadedAgent } from "./registry";

export class NotConfiguredError extends Error {}

export type LLMResult = { text: string; provider: string; model: string; inputTokens: number; outputTokens: number; usedFallback: boolean };

/**
 * Memanggil LLM untuk agent: provider utama → retry (error sementara) → fallback provider.
 * Setiap panggilan dicatat di api_usage. Tidak ada jawaban palsu: jika semua gagal, error dilempar.
 */
export async function callAgentLLM(opts: {
  loaded: LoadedAgent;
  userId: string;
  taskId?: string | null;
  system?: string;
  messages: ChatMessage[];
  onText?: (t: string) => void;
  onAttempt?: (info: { provider: string; model: string; attempt: number; isFallback: boolean }) => void;
  maxTokens?: number;
}): Promise<LLMResult> {
  const { config, agent } = opts.loaded;
  const chain = providerChain(config).filter((c) => c.apiKey && c.model);
  if (!chain.length) throw new NotConfiguredError(`${agent.name}: API key NOT CONFIGURED untuk provider ${config.provider}${config.fallbackProvider ? ` / ${config.fallbackProvider}` : ""}.`);
  const errors: string[] = [];
  for (const c of chain) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      opts.onAttempt?.({ provider: c.provider, model: c.model, attempt, isFallback: c.isFallback });
      const started = Date.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), config.timeoutMs);
      let text = "";
      let inTok = 0;
      let outTok = 0;
      try {
        const stream = streamProvider({
          provider: c.provider,
          model: c.model,
          apiKey: c.apiKey!,
          baseUrl: c.baseUrl,
          system: [config.systemPrompt, opts.system].filter(Boolean).join("\n\n"),
          messages: opts.messages,
          temperature: config.temperature,
          maxTokens: opts.maxTokens ?? config.maxTokens,
          signal: ctrl.signal,
        });
        for await (const ch of stream) {
          if (ch.type === "text") {
            text += ch.text;
            opts.onText?.(ch.text);
          } else {
            inTok = ch.inputTokens;
            outTok = ch.outputTokens;
          }
        }
        clearTimeout(timer);
        if (!text.trim()) throw new ProviderError(`${c.provider}: respons kosong`, 502, true);
        await db.insert(apiUsage).values({ userId: opts.userId, agentId: agent.id, taskId: opts.taskId ?? null, provider: c.provider, model: c.model, inputTokens: inTok, outputTokens: outTok, latencyMs: Date.now() - started, success: true });
        await db.update(agentConfigs).set({ connectionStatus: "CONNECTED", lastError: null }).where(eq(agentConfigs.agentId, agent.id));
        return { text, provider: c.provider, model: c.model, inputTokens: inTok, outputTokens: outTok, usedFallback: c.isFallback };
      } catch (e) {
        clearTimeout(timer);
        const msg = ctrl.signal.aborted ? `${c.provider}: timeout ${config.timeoutMs} ms` : (e as Error).message;
        errors.push(msg);
        await db.insert(apiUsage).values({ userId: opts.userId, agentId: agent.id, taskId: opts.taskId ?? null, provider: c.provider, model: c.model, latencyMs: Date.now() - started, success: false, error: msg.slice(0, 1000) });
        // Jika sebagian teks sudah ter-stream, jangan retry (hindari duplikasi output)
        if (text) throw new ProviderError(`Stream terputus: ${msg}`);
        const retryable = e instanceof ProviderError ? e.retryable : true;
        if (!retryable || attempt === 2) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }
  await db.update(agentConfigs).set({ connectionStatus: "FAILED", lastError: errors.join(" | ").slice(0, 1000) }).where(eq(agentConfigs.agentId, agent.id));
  throw new Error(errors.join(" | "));
}
