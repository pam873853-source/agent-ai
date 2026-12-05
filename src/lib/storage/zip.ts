import { unzipSync, zipSync, strToU8 } from "fflate";
import { isIgnored, isTextPath, sanitizeRelPath } from "./paths";

export const ZIP_LIMITS = {
  maxEntries: 3000,
  maxTotalUncompressed: 60 * 1024 * 1024,
  maxTextFile: 512 * 1024,
  maxTextFilesKept: 800,
};

export type ExtractedFile = { path: string; content: string; size: number };
export type ExtractReport = { files: ExtractedFile[]; skipped: { path: string; reason: string }[]; totalEntries: number };

/**
 * Ekstraksi ZIP yang aman: validasi path (anti ZIP Slip), batas jumlah entry,
 * batas total ukuran ter-ekstrak (anti zip bomb), hanya file teks yang disimpan.
 * Tidak ada file pengguna yang dieksekusi.
 */
export function extractZipSafe(buf: Uint8Array): ExtractReport {
  const skipped: { path: string; reason: string }[] = [];
  let entries = 0;
  let declaredTotal = 0;
  const raw = unzipSync(buf, {
    filter(f) {
      entries++;
      if (entries > ZIP_LIMITS.maxEntries) throw new Error(`ZIP berisi lebih dari ${ZIP_LIMITS.maxEntries} file.`);
      if (f.name.endsWith("/")) return false;
      const safe = sanitizeRelPath(f.name);
      if (!safe) {
        skipped.push({ path: f.name, reason: "path tidak aman (path traversal)" });
        return false;
      }
      if (isIgnored(safe)) return false;
      if (!isTextPath(safe)) {
        skipped.push({ path: safe, reason: "bukan file teks/kode" });
        return false;
      }
      if (f.originalSize > ZIP_LIMITS.maxTextFile) {
        skipped.push({ path: safe, reason: "file terlalu besar" });
        return false;
      }
      declaredTotal += f.originalSize;
      if (declaredTotal > ZIP_LIMITS.maxTotalUncompressed) throw new Error("Total ukuran ekstraksi ZIP melebihi batas.");
      return true;
    },
  });
  let actualTotal = 0;
  let files: ExtractedFile[] = [];
  for (const [name, data] of Object.entries(raw)) {
    actualTotal += data.byteLength;
    if (actualTotal > ZIP_LIMITS.maxTotalUncompressed) throw new Error("Total ukuran ekstraksi ZIP melebihi batas.");
    if (data.byteLength > ZIP_LIMITS.maxTextFile) continue;
    if (data.subarray(0, 8000).includes(0)) {
      skipped.push({ path: name, reason: "file biner" });
      continue;
    }
    files.push({ path: sanitizeRelPath(name)!, content: new TextDecoder().decode(data), size: data.byteLength });
  }
  // Jika semua file berada dalam satu folder root, buang folder root tersebut
  const tops = new Set(files.map((f) => f.path.split("/")[0]));
  if (tops.size === 1 && files.every((f) => f.path.includes("/"))) {
    const top = [...tops][0] + "/";
    files = files.map((f) => ({ ...f, path: f.path.slice(top.length) }));
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  if (files.length > ZIP_LIMITS.maxTextFilesKept) {
    for (const f of files.slice(ZIP_LIMITS.maxTextFilesKept)) skipped.push({ path: f.path, reason: "melebihi batas jumlah file" });
    files = files.slice(0, ZIP_LIMITS.maxTextFilesKept);
  }
  return { files, skipped, totalEntries: entries };
}

export function buildZip(rootName: string, files: { path: string; content: string }[]) {
  const tree: Record<string, Uint8Array> = {};
  for (const f of files) {
    const safe = sanitizeRelPath(f.path);
    if (safe) tree[`${rootName}/${safe}`] = strToU8(f.content);
  }
  return zipSync(tree, { level: 6 });
}
