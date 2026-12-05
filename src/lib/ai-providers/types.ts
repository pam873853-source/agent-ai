export type ChatImage = { mime: string; base64: string };
export type ChatMessage = { role: "user" | "assistant"; content: string; images?: ChatImage[] };

export type ProviderRequest = {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl?: string | null;
  system: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens: number;
  signal?: AbortSignal;
};

export type StreamChunk =
  | { type: "text"; text: string }
  | { type: "usage"; inputTokens: number; outputTokens: number };

export class ProviderError extends Error {
  constructor(message: string, public status?: number, public retryable = false) {
    super(message);
  }
}
