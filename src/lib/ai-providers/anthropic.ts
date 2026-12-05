import { readSSE } from "./sse";
import { ProviderError, type ProviderRequest, type StreamChunk } from "./types";

export async function* streamAnthropic(r: ProviderRequest, withTemp = true): AsyncGenerator<StreamChunk> {
  const body: Record<string, unknown> = {
    model: r.model,
    max_tokens: r.maxTokens,
    system: r.system,
    stream: true,
    messages: r.messages.map((m) => ({
      role: m.role,
      content: [
        ...(m.images ?? []).map((img) => ({
          type: "image",
          source: { type: "base64", media_type: img.mime, data: img.base64 },
        })),
        { type: "text", text: m.content || "(lihat lampiran)" },
      ],
    })),
  };
  if (withTemp && r.temperature !== undefined) body.temperature = r.temperature;
  const res = await fetch(`${r.baseUrl || "https://api.anthropic.com"}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": r.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
    signal: r.signal,
  });
  if (!res.ok) {
    const t = await res.text();
    if (withTemp && res.status === 400 && /temperature/i.test(t)) {
      yield* streamAnthropic(r, false);
      return;
    }
    throw new ProviderError(`Anthropic ${res.status}: ${t.slice(0, 400)}`, res.status, res.status === 429 || res.status >= 500);
  }
  let input = 0;
  let output = 0;
  for await (const ev of readSSE(res)) {
    if (ev.data === "[DONE]") break;
    const d = JSON.parse(ev.data);
    if (d.type === "message_start") input = d.message?.usage?.input_tokens ?? 0;
    else if (d.type === "content_block_delta" && d.delta?.type === "text_delta") yield { type: "text", text: d.delta.text };
    else if (d.type === "message_delta") output = d.usage?.output_tokens ?? output;
    else if (d.type === "error") throw new ProviderError(`Anthropic: ${d.error?.message ?? "stream error"}`, 500, true);
  }
  yield { type: "usage", inputTokens: input, outputTokens: output };
}
