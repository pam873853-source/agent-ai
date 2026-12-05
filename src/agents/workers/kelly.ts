import "server-only";
import { z } from "zod";
import { AGENT_BY_ID, type AgentId } from "@/config/agents";
import { callAgentLLM } from "../llm";
import { loadAgent } from "../registry";
import { runLLMTask, type WorkerInput } from "./base";

/** KELLY — percakapan natural. */
export async function runKellyChat(input: WorkerInput) {
  return runLLMTask(input, {
    saveFiles: false,
    userContent: [input.instruction, input.attachmentsText ? `\nLAMPIRAN:\n${input.attachmentsText}` : ""].join("\n"),
  });
}

const PlanSchema = z.object({
  reply: z.string().min(1),
  projectName: z.string().optional(),
  steps: z
    .array(
      z.object({
        agent: z.enum(["misel", "raka", "bima", "liana", "dimas"]),
        title: z.string().min(1).max(140),
        instruction: z.string().min(1),
      }),
    )
    .min(1)
    .max(8),
});
export type Plan = z.infer<typeof PlanSchema>;

export function defaultPlan(request: string): Plan {
  const needsBackend = /\b(login|auth|database|db|api|backend|toko online|e-?commerce|checkout|admin|crud|keranjang|pembayaran|user)\b/i.test(request);
  const steps: Plan["steps"] = [
    { agent: "misel", title: "Membuat desain UI/UX", instruction: `Rancang UI/UX lengkap untuk: ${request}` },
    { agent: "raka", title: "Membuat frontend", instruction: `Implementasikan frontend berdasarkan desain MISEL untuk: ${request}` },
  ];
  if (needsBackend) steps.push({ agent: "bima", title: "Membuat backend & database", instruction: `Bangun backend, API, dan skema database untuk: ${request}` });
  steps.push({ agent: "dimas", title: "Menguji proyek", instruction: "Uji seluruh file proyek hasil kerja tim dan laporkan bug." });
  return { reply: "Baik! Saya akan membagi pekerjaan kepada tim.", steps };
}

/**
 * KELLY membuat rencana kerja via LLM (JSON). Jika Kelly tidak terkonfigurasi
 * atau output tidak valid, sistem memakai rencana berbasis aturan dan menandainya dengan jujur.
 */
export async function planWithKelly(userId: string, request: string, taskId: string): Promise<{ plan: Plan; source: "llm" | "rules"; note?: string }> {
  const loaded = await loadAgent("kelly");
  if (!loaded || !loaded.agent.enabled) return { plan: defaultPlan(request), source: "rules", note: "KELLY nonaktif" };
  try {
    const res = await callAgentLLM({
      loaded,
      userId,
      taskId,
      maxTokens: 2000,
      system: `Kamu sedang membuat RENCANA KERJA. Balas HANYA dengan JSON valid (tanpa markdown) dengan bentuk:
{"reply":"kalimat ramah singkat untuk pengguna","projectName":"nama-proyek","steps":[{"agent":"misel|raka|bima|liana|dimas","title":"judul singkat","instruction":"instruksi detail dan spesifik"}]}
Aturan: urutan umum misel → raka → bima (jika butuh backend/database) → dimas. Liana tidak perlu dimasukkan (otomatis dipanggil jika Dimas menemukan bug). Maksimal 6 langkah. Instruksi harus spesifik terhadap permintaan.`,
      messages: [{ role: "user", content: request }],
    });
    const jsonText = res.text.slice(res.text.indexOf("{"), res.text.lastIndexOf("}") + 1);
    const plan = PlanSchema.parse(JSON.parse(jsonText));
    return { plan, source: "llm" };
  } catch (e) {
    return { plan: defaultPlan(request), source: "rules", note: (e as Error).message.slice(0, 300) };
  }
}

export async function runKellySummary(input: WorkerInput, results: { agent: AgentId; title: string; ok: boolean; files: string[]; excerpt: string; error?: string }[]) {
  const report = results
    .map((r) => `- ${AGENT_BY_ID[r.agent].name} — ${r.title}: ${r.ok ? "SELESAI" : `GAGAL (${r.error})`}${r.files.length ? ` | file: ${r.files.join(", ")}` : ""}\n  ringkasan: ${r.excerpt.replace(/\s+/g, " ").slice(0, 600)}`)
    .join("\n");
  return runLLMTask(input, {
    saveFiles: false,
    maxTokens: 1500,
    userContent: `Rangkum hasil kerja tim untuk pengguna secara jujur dan ringkas (apa yang selesai, apa yang gagal, file yang dihasilkan, dan langkah berikutnya). Jangan mengarang hasil.\n\nPERMINTAAN AWAL:\n${input.instruction}\n\nHASIL NYATA TIAP AGENT:\n${report}`,
  });
}
