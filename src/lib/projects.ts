import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { projectFiles, projects } from "./schema";
import { sanitizeRelPath } from "./storage/paths";
import { HttpError } from "./api";

export type ParsedFiles = { files: { path: string; content: string }[]; deletes: string[] };

const FENCE = /(`{3,})([\w+#.-]*)[ \t]+(?:path|file)=["']?([^\s"'`]+)["']?[^\n]*\n([\s\S]*?)\n\1(?!`)/g;

/** Mengambil blok kode ```lang path=... dari output agent menjadi daftar file. */
export function parseFileBlocks(text: string): ParsedFiles {
  const files = new Map<string, string>();
  for (const m of text.matchAll(FENCE)) {
    const p = sanitizeRelPath(m[3]);
    if (p && m[4].length <= 400_000) files.set(p, m[4] + "\n");
  }
  const deletes: string[] = [];
  for (const m of text.matchAll(/^DELETE\s+([^\s`]+)\s*$/gm)) {
    const p = sanitizeRelPath(m[1]);
    if (p) deletes.push(p);
  }
  return { files: [...files].map(([path, content]) => ({ path, content })), deletes };
}

export async function writeProjectFiles(projectId: string, files: { path: string; content: string }[], agentId?: string | null) {
  if (!files.length) return;
  await db
    .insert(projectFiles)
    .values(files.map((f) => ({ projectId, path: f.path, content: f.content, size: Buffer.byteLength(f.content), createdByAgent: agentId ?? null })))
    .onConflictDoUpdate({
      target: [projectFiles.projectId, projectFiles.path],
      set: {
        content: sql`excluded.content`,
        size: sql`excluded.size`,
        createdByAgent: sql`excluded.created_by_agent`,
        updatedAt: new Date(),
      },
    });
  await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
}

export async function deleteProjectFiles(projectId: string, paths: string[]) {
  if (!paths.length) return;
  await db.delete(projectFiles).where(and(eq(projectFiles.projectId, projectId), inArray(projectFiles.path, paths)));
}

export async function applyParsed(projectId: string, parsed: ParsedFiles, agentId?: string) {
  await writeProjectFiles(projectId, parsed.files, agentId);
  await deleteProjectFiles(projectId, parsed.deletes);
}

export async function getProjectFiles(projectId: string) {
  return db
    .select({ path: projectFiles.path, content: projectFiles.content, size: projectFiles.size, createdByAgent: projectFiles.createdByAgent, updatedAt: projectFiles.updatedAt })
    .from(projectFiles)
    .where(eq(projectFiles.projectId, projectId))
    .orderBy(asc(projectFiles.path));
}

export async function getOwnedProject(projectId: string, userId: string) {
  const [p] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.userId, userId))).limit(1);
  if (!p) throw new HttpError(404, "Proyek tidak ditemukan.");
  return p;
}

export async function createProject(userId: string, name: string, description = "", source = "generated") {
  const [p] = await db.insert(projects).values({ userId, name: name.slice(0, 80) || "Proyek baru", description, source }).returning();
  return p;
}

export function toTree(paths: string[]) {
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const p of [...paths].sort()) {
    const parts = p.split("/");
    for (let i = 0; i < parts.length; i++) {
      const key = parts.slice(0, i + 1).join("/");
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(`${"  ".repeat(i)}${parts[i]}${i < parts.length - 1 ? "/" : ""}`);
    }
  }
  return lines.join("\n");
}

/** Konteks proyek untuk prompt agent: tree + isi file (dibatasi). */
export function projectContext(files: { path: string; content: string }[], opts: { maxChars?: number; prefer?: string[] } = {}) {
  const max = opts.maxChars ?? 60_000;
  const tree = toTree(files.map((f) => f.path));
  const prefer = opts.prefer ?? [];
  const score = (p: string) =>
    (prefer.some((x) => p.includes(x)) ? 0 : 10) +
    (/package\.json$|index\.(html|js|ts|tsx)$|page\.tsx$|app\.(js|ts|py|php)$|main\./.test(p) ? 0 : 3) +
    (/\.(md|lock|svg)$/.test(p) ? 5 : 0);
  const ordered = [...files].sort((a, b) => score(a.path) - score(b.path));
  let used = tree.length;
  const parts: string[] = [];
  const omitted: string[] = [];
  for (const f of ordered) {
    const block = `\n--- FILE: ${f.path} ---\n${f.content}`;
    if (used + block.length > max) {
      omitted.push(f.path);
      continue;
    }
    used += block.length;
    parts.push(block);
  }
  return `STRUKTUR PROYEK:\n${tree}\n${parts.join("\n")}${omitted.length ? `\n\n(File tidak disertakan karena batas konteks: ${omitted.slice(0, 50).join(", ")})` : ""}`;
}
