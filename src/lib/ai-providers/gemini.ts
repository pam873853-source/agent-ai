import { readSSE } from "./sse";
import { ProviderError, type ProviderRequest, type StreamChunk } from "./types";

export async function* streamGemini(r: ProviderRequest): AsyncGenerator<StreamChunk> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(r.model)}:streamGenerateContent?alt=sse`;
  const body = {
    systemInstruction: { parts: [{ text: r.system }] },
    contents: r.messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [
        ...(m.images ?? []).map((img) => ({ inlineData: { mimeType: img.mime, data: img.base64 } })),
        { text: m.content || "(lihat lampiran)" },
      ],
    })),
    generationConfig: { temperature: r.temperature, maxOutputTokens: r.maxTokens },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": r.apiKey },
    body: JSON.stringify(body),
    signal: r.signal,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new ProviderError(`Gemini ${res.status}: ${t.slice(0, 400)}`, res.status, res.status === 429 || res.status >= 500);
  }
  let input = 0;
  let output = 0;
  for await (const ev of readSSE(res)) {
    const d = JSON.parse(ev.data);
    if (d.error) throw new ProviderError(`Gemini: ${d.error.message}`, 500, true);
    for (const p of d.candidates?.[0]?.content?.parts ?? []) if (p.text && !p.thought) yield { type: "text", text: p.text };
    if (d.usageMetadata) {
      input = d.usageMetadata.promptTokenCount ?? input;
      output = d.usageMetadata.candidatesTokenCount ?? output;
    }
  }
  yield { type: "usage", inputTokens: input, outputTokens: output };
}
