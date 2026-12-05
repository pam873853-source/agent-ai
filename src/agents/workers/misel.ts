import "server-only";
import { runLLMTask, type WorkerInput } from "./base";

/** MISEL — 3D Designer & UI/UX Specialist. Output: spesifikasi desain + handoff ke RAKA. */
export async function runMisel(input: WorkerInput) {
  return runLLMTask(input, {
    saveFiles: true,
    userContent: [
      input.handoff ? `KONTEKS DARI TIM:\n${input.handoff}\n` : "",
      `TUGAS UNTUK MISEL:\n${input.instruction}`,
      input.images?.length ? `\n(${input.images.length} screenshot/gambar dilampirkan — analisis secara detail.)` : "",
      input.attachmentsText ? `\nLAMPIRAN:\n${input.attachmentsText}` : "",
      `\nSimpan juga spesifikasi lengkapmu sebagai file:\n\`\`\`md path=design/DESIGN_SPEC.md\n...\n\`\`\``,
    ].join("\n"),
  });
}
