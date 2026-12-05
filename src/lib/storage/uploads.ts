import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { uploadedFiles } from "../schema";

/**
 * Penyimpanan file upload. Default: PostgreSQL (bytea) — cocok untuk Vercel
 * yang tidak memiliki disk persisten. Jika STORAGE_PATH diisi, file disimpan ke disk.
 */
export async function saveUpload(opts: {
  userId: string;
  name: string;
  mime: string;
  kind: string;
  data: Buffer;
  projectId?: string | null;
}) {
  const root = process.env.STORAGE_PATH;
  let storage = "db";
  let storageKey: string | null = null;
  let data: Buffer | null = opts.data;
  if (root) {
    storage = "disk";
    storageKey = `${opts.userId}/${randomUUID()}`;
    const full = path.resolve(root, storageKey);
    if (!full.startsWith(path.resolve(root))) throw new Error("storage path invalid");
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, opts.data);
    data = null;
  }
  const [row] = await db
    .insert(uploadedFiles)
    .values({
      userId: opts.userId,
      originalName: opts.name.slice(0, 200),
      mime: opts.mime,
      size: opts.data.byteLength,
      kind: opts.kind,
      storage,
      storageKey,
      data,
      projectId: opts.projectId ?? null,
    })
    .returning({ id: uploadedFiles.id });
  return row.id;
}

export async function readUpload(id: string) {
  const [row] = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, id)).limit(1);
  if (!row) return null;
  if (row.storage === "disk" && row.storageKey && process.env.STORAGE_PATH) {
    const full = path.resolve(process.env.STORAGE_PATH, row.storageKey);
    return { ...row, data: await readFile(full) };
  }
  return row;
}
