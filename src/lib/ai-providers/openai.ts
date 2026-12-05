import { readSSE } from "./sse";
import { ProviderError, type ProviderRequest, type StreamChunk } from "./types";

const BASE: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

/** OpenAI Chat Completions — juga dipakai Groq, OpenRouter, dan provider OpenAI-compatible. */
export async function* streamOpenAICompat(r: ProviderRequest, withTemp = true): AsyncGenerator<StreamChunk> {
  const base = (r.provider === "openai-compatible" ? r.baseUrl : BASE[r.provider]) || BASE.openai;
  const isOpenAI = r.provider === "openai";
  const body: Record<string, unknown> = {
    model: r.model,
    stream: true,
    stream_options: { include_usage: true },
    messages: [
      { role: isOpenAI ? "developer" : "system", content: r.system },
      ...r.messages.map((m) =>
        m.images?.length
          ? {
              role: m.role,
              content: [
                { type: "text", text: m.content || "(lihat lampiran)" },
                ...m.images.map((img) => ({ type: "image_url", image_url: { url: `data:${img.mime};base64,${img.base64}` } })),
              ],
            }
          : { role: m.role, content: m.content },
      ),
    ],
  };
  body[isOpenAI ? "max_completion_tokens" : "max_tokens"] = r.maxTokens;
  if (withTemp && r.temperature !== undefined) body.temperature = r.temperature;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    authorization: `Bearer ${r.apiKey}`,
  };
  if (r.provider === "openrouter") {
    headers["HTTP-Referer"] = process.env.APP_URL || "http://localhost:3000";
    headers["X-Title"] = "AGENT AI - 6 PEKERJA";
  }
  const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: r.signal,
  });
  if (!res.ok) {
    const t = await res.text();
    if (withTemp && res.status === 400 && /temperature/i.test(t)) {
      yield* streamOpenAICompat(r, false);
      return;
    }
    throw new ProviderError(`${r.provider} ${res.status}: ${t.slice(0, 400)}`, res.status, res.status === 429 || res.status >= 500);
  }
  let input = 0;
  let output = 0;
  for await (const ev of readSSE(res)) {
    if (ev.data === "[DONE]") break;
    let d;
    try {
      d = JSON.parse(ev.data);
    } catch {
      continue;
    }
    if (d.error) throw new ProviderError(`${r.provider}: ${d.error.message ?? "stream error"}`, 500, true);
    const text = d.choices?.[0]?.delta?.content;
    if (text) yield { type: "text", text };
    if (d.usage) {
      input = d.usage.prompt_tokens ?? input;
      output = d.usage.completion_tokens ?? output;
    }
  }
  yield { type: "usage", inputTokens: input, outputTokens: output };
}
