import "server-only";
import { projectContext } from "@/lib/projects";
import { currentProjectFiles, runLLMTask, type WorkerInput } from "./base";

/** RAKA — Frontend Coder */
export async function runRaka(input: WorkerInput) {
  const files = await currentProjectFiles(input.state);
  const ctx = files.length ? `\n\nPROYEK SAAT INI (baca sebelum mengubah):\n${projectContext(files, { maxChars: 50_000 })}` : "";
  return runLLMTask(input, {
    userContent: [
      input.handoff ? `KONTEKS DARI TIM:\n${input.handoff}\n` : "",
      `TUGAS UNTUK RAKA:\n${input.instruction}`,
      input.attachmentsText ? `\nLAMPIRAN PENGGUNA:\n${input.attachmentsText}` : "",
      ctx,
      `\nBuat frontend yang lengkap & dapat langsung dijalankan. Jika tidak ada framework yang diminta, gunakan HTML/CSS/JS murni (index.html, styles.css, script.js). Sertakan README.md singkat.`,
    ].join("\n"),
  });
}
