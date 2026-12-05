import "server-only";
import { projectContext } from "@/lib/projects";
import { formatReport, runStaticChecks } from "@/lib/qa/static";
import { postEvent } from "../communication";
import { currentProjectFiles, runLLMTask, type WorkerInput } from "./base";

/**
 * LIANA — Bug Fixer.
 * Alur: baca struktur proyek → jalankan pemeriksaan statis nyata → LLM menemukan akar masalah
 * & menulis file perbaikan → sistem menjalankan pemeriksaan ulang → laporkan perbandingan.
 */
export async function runLiana(input: WorkerInput) {
  const { state } = input;
  const before = await currentProjectFiles(state);
  let staticBefore = "";
  let beforeErrors = 0;
  if (before.length) {
    state.emit({ type: "status", agentId: "liana", state: "reading", label: `LIANA sedang membaca ${before.length} file proyek...` });
    const rep = runStaticChecks(before);
    beforeErrors = rep.errors;
    staticBefore = formatReport(rep);
    await postEvent(state.emit, state.conversationId, "liana", `LIANA memeriksa struktur proyek: ${before.length} file, ${rep.errors} error & ${rep.warnings} peringatan terdeteksi otomatis.`);
  }
  const mentioned = [...(input.instruction + (input.handoff ?? "")).matchAll(/([\w./-]+\.(?:js|jsx|ts|tsx|py|php|html|css|json))/g)].map((m) => m[1]);
  const res = await runLLMTask(input, {
    userContent: [
      input.handoff ? `LAPORAN / KONTEKS DARI TIM:\n${input.handoff}\n` : "",
      `TUGAS UNTUK LIANA:\n${input.instruction}`,
      input.images?.length ? `\n(${input.images.length} screenshot error dilampirkan.)` : "",
      input.attachmentsText ? `\nLAMPIRAN PENGGUNA (kode/log):\n${input.attachmentsText}` : "",
      staticBefore ? `\nHASIL PEMERIKSAAN OTOMATIS SEBELUM PERBAIKAN:\n${staticBefore}` : "",
      before.length ? `\n${projectContext(before, { maxChars: 70_000, prefer: mentioned })}` : "",
      `\nFormat jawaban: ## Penyebab Masalah, ## Perbaikan (file lengkap dengan path=), ## Cara Verifikasi.` +
        (before.length ? " Gunakan path file yang sama persis dengan struktur proyek." : " Jika pengguna menempelkan kode tanpa proyek, kembalikan file perbaikan dengan nama file yang sesuai."),
    ].join("\n"),
  });
  if (res.ok && res.files.length && state.projectId) {
    state.emit({ type: "status", agentId: "liana", state: "working", label: "Sistem menjalankan pemeriksaan ulang..." });
    const after = runStaticChecks(await currentProjectFiles(state));
    await postEvent(
      state.emit,
      state.conversationId,
      "liana",
      `Pemeriksaan ulang setelah perbaikan LIANA: ${after.errors} error (sebelumnya ${beforeErrors}), ${after.warnings} peringatan. ${res.files.length} file diperbarui — unduh ZIP dari halaman Projects.`,
      { kind: "recheck", before: beforeErrors, after: after.errors },
    );
    res.meta = { ...res.meta, recheck: { before: beforeErrors, after: after.errors } };
  }
  return res;
}
