import "server-only";
import { streamAnthropic } from "./anthropic";
import { streamGemini } from "./gemini";
import { streamOpenAICompat } from "./openai";
import { ProviderError, type ProviderRequest, type StreamChunk } from "./types";

export * from "./types";

export function streamProvider(r: ProviderRequest): AsyncGenerator<StreamChunk> {
  switch (r.provider) {
    case "anthropic":
      return streamAnthropic(r);
    case "gemini":
      return streamGemini(r);
    case "openai":
    case "groq":
    case "openrouter":
    case "openai-compatible":
      return streamOpenAICompat(r);
    default:
      throw new ProviderError(`Provider tidak dikenal: ${r.provider}`);
  }
}
