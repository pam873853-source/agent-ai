import "server-only";
import { formatReport, runStaticChecks, type StaticReport } from "@/lib/qa/static";
import { formatUrlReport, testUrl } from "@/lib/qa/url";
import { db } from "@/lib/db";
import { messages } from "@/lib/schema";
import { loadAgent } from "../registry";
import { logTask, setAgentStatus, updateTask } from "../communication";
import { postEvent } from "../communication";
import { currentProjectFiles, emitTask, runLLMTask, type WorkerInput, type WorkerResult } from "./base";

export type DimasResult = WorkerResult & { verdict: "PASS" | "FAIL"; automated: string; errors: number; staticReport?: StaticReport };

/**
 * DIMAS — QA Tester. Menjalankan pengujian otomatis NYATA (static analysis proyek
 * atau HTTP test URL publik), lalu LLM menyusun laporan QA dari hasil tersebut.
 */
export async function runDimas(input: WorkerInput): Promise<DimasResult> {
  const { state, task } = input;
  let automated = "";
  let errors = 0;
  let staticReport: StaticReport | undefined;
  state.emit({ type: "status", agentId: "dimas", state: "working", label: "DIMAS IS TESTING..." });
  try {
    if (input.url) {
      await postEvent(state.emit, state.conversationId, "dimas", `DIMAS menguji ${input.url} (HTTP, header keamanan, HTML, link internal)...`);
      const r = await testUrl(input.url);
      automated = formatUrlReport(r);
      errors = r.errors;
    } else {
      const files = await currentProjectFiles(state);
      if (!files.length) {
        automated = "Tidak ada file proyek untuk diuji. Unggah ZIP proyek atau sertakan URL website (http/https).";
      } else {
        await postEvent(state.emit, state.conversationId, "dimas", `DIMAS menjalankan pemeriksaan otomatis pada ${files.length} file proyek...`);
        staticReport = runStaticChecks(files);
        automated = formatReport(staticReport);
        errors = staticReport.errors;
      }
    }
  } catch (e) {
    automated = `Pengujian otomatis gagal: ${(e as Error).message}`;
    errors = 1;
  }
  await logTask(task.id, "dimas", automated.split("\n")[0]);

  const loaded = await loadAgent("dimas");
  const res = await runLLMTask(input, {
    saveFiles: false,
    userContent: [
      input.handoff ? `KONTEKS DARI TIM:\n${input.handoff}\n` : "",
      `TUGAS UNTUK DIMAS:\n${input.instruction}`,
      `\nHASIL PENGUJIAN OTOMATIS (benar-benar dijalankan sistem):\n${automated}`,
      `\nSusun laporan QA. Sertakan juga rencana test Playwright (kode) untuk alur utama bila relevan.`,
    ].join("\n"),
  });

  if (!res.ok && loaded) {
    // LLM tidak tersedia: tetap sajikan hasil pengujian otomatis yang nyata (tanpa narasi AI)
    const verdict = errors > 0 ? "FAIL" : "PASS";
    const text = `**Laporan pengujian otomatis (tanpa ringkasan AI — ${res.error})**\n\n\`\`\`text\n${automated}\n\`\`\`\n\nVERDICT: ${verdict}`;
    const [m] = await db.insert(messages).values({ conversationId: state.conversationId, role: "assistant", agentId: "dimas", content: text, meta: { automatedOnly: true, taskId: task.id } }).returning({ id: messages.id });
    state.emit({ type: "message_start", agentId: "dimas", tempId: m.id });
    state.emit({ type: "delta", tempId: m.id, text });
    state.emit({ type: "message_end", tempId: m.id, messageId: m.id, agentId: "dimas", files: [] });
    const t = await updateTask(task.id, { status: "COMPLETED", progress: 100, result: text, error: `LLM: ${res.error}`, completedAt: new Date() });
    emitTask(state, t);
    await setAgentStatus("dimas", "IDLE", "", task.id);
    return { ok: true, text, files: [], verdict, automated, errors, staticReport };
  }
  const verdictMatch = /VERDICT:\s*(PASS|FAIL)/i.exec(res.text);
  const verdict = (verdictMatch?.[1]?.toUpperCase() as "PASS" | "FAIL") ?? (errors > 0 ? "FAIL" : "PASS");
  return { ...res, verdict: errors > 0 ? "FAIL" : verdict, automated, errors, staticReport };
}
