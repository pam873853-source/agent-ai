import { handler, json, HttpError } from "@/lib/api";
import { saveUpload } from "@/lib/storage/uploads";
import { extractZipSafe } from "@/lib/storage/zip";
import { createProject, writeProjectFiles } from "@/lib/projects";
import { isTextPath } from "@/lib/storage/paths";
import { getSetting } from "@/lib/settings";
import { db } from "@/lib/db";
import { uploadedFiles } from "@/lib/schema";
import { eq } from "drizzle-orm";

const IMAGE_MIME = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function detectKind(name: string, mime: string, buf: Buffer) {
  const lower = name.toLowerCase();
  // validasi magic bytes, bukan hanya ekstensi
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return lower.endsWith(".zip") ? "zip" : null;
  if (IMAGE_MIME.includes(mime)) {
    const sig = buf.subarray(0, 12).toString("hex");
    const ok = sig.startsWith("89504e47") || sig.startsWith("ffd8ff") || sig.startsWith("47494638") || (sig.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP");
    return ok ? "image" : null;
  }
  if (buf.subarray(0, 8000).includes(0)) return null;
  if (/\.(log|txt)$/.test(lower)) return "log";
  if (isTextPath(lower)) return "code";
  return null;
}

/** POST /api/files/upload — multipart: file. ZIP diekstrak aman menjadi proyek. */
export const POST = handler({ auth: "user", rate: { limit: 30, windowSec: 600, key: "upload" } }, async ({ req, user }) => {
  const maxMb = await getSetting("max_upload_mb");
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxMb * 1024 * 1024 + 4096) throw new HttpError(413, `Ukuran file maksimal ${maxMb} MB.`);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "File tidak ditemukan.");
  if (file.size > maxMb * 1024 * 1024) throw new HttpError(413, `Ukuran file maksimal ${maxMb} MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "upload";
  const kind = detectKind(name, file.type, buf);
  if (!kind) throw new HttpError(415, "Tipe file tidak didukung. Gunakan ZIP, gambar (PNG/JPG/WEBP/GIF), file kode, atau log.");

  let projectId: string | null = null;
  let report: { files: number; skipped: number; totalEntries: number } | undefined;
  if (kind === "zip") {
    let extracted;
    try {
      extracted = extractZipSafe(new Uint8Array(buf));
    } catch (e) {
      throw new HttpError(422, `ZIP ditolak: ${(e as Error).message}`);
    }
    if (!extracted.files.length) throw new HttpError(422, "ZIP tidak berisi file kode/teks yang dapat dianalisis.");
    const p = await createProject(user.id, name.replace(/\.zip$/i, ""), `Diunggah dari ${name}`, "upload");
    projectId = p.id;
    for (let i = 0; i < extracted.files.length; i += 100) await writeProjectFiles(p.id, extracted.files.slice(i, i + 100), null);
    report = { files: extracted.files.length, skipped: extracted.skipped.length, totalEntries: extracted.totalEntries };
  }
  const id = await saveUpload({ userId: user.id, name, mime: file.type || "application/octet-stream", kind, data: buf, projectId });
  return json({ file: { id, name, kind, size: buf.byteLength, mime: file.type, projectId }, report }, 201);
});

export const GET = handler({ auth: "user" }, async ({ user }) => {
  const rows = await db
    .select({ id: uploadedFiles.id, name: uploadedFiles.originalName, kind: uploadedFiles.kind, size: uploadedFiles.size, mime: uploadedFiles.mime, projectId: uploadedFiles.projectId, createdAt: uploadedFiles.createdAt })
    .from(uploadedFiles)
    .where(eq(uploadedFiles.userId, user.id))
    .orderBy(uploadedFiles.createdAt);
  return json({ files: rows.reverse() });
});
