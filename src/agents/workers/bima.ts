import "server-only";
import { projectContext } from "@/lib/projects";
import { currentProjectFiles, runLLMTask, type WorkerInput } from "./base";

/** BIMA — Backend Engineer */
export async function runBima(input: WorkerInput) {
  const files = await currentProjectFiles(input.state);
  const ctx = files.length ? `\n\nPROYEK SAAT INI:\n${projectContext(files, { maxChars: 45_000 })}` : "";
  return runLLMTask(input, {
    userContent: [
      input.handoff ? `KONTEKS DARI TIM:\n${input.handoff}\n` : "",
      `TUGAS UNTUK BIMA:\n${input.instruction}`,
      input.attachmentsText ? `\nLAMPIRAN PENGGUNA:\n${input.attachmentsText}` : "",
      ctx,
      `\nBangun backend yang benar-benar terhubung ke database (default: Node.js/Next.js Route Handlers + PostgreSQL). Sertakan skema SQL/ORM, validasi input, penanganan error, .env.example, dan update README.md bagian "Backend". Integrasikan dengan frontend yang sudah ada jika ada.`,
    ].join("\n"),
  });
}
