import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { projectFiles } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { deleteProjectFiles, getOwnedProject, writeProjectFiles } from "@/lib/projects";
import { sanitizeRelPath } from "@/lib/storage/paths";
import { FileWriteSchema } from "@/lib/validation";

function params2(id: string, raw: string | null) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Tidak ditemukan");
  const path = sanitizeRelPath(raw ?? "");
  if (!path) throw new HttpError(400, "Path file tidak valid.");
  return path;
}

/** GET ?path= — baca isi file */
export const GET = handler<{ id: string }>({ auth: "user" }, async ({ req, user, params }) => {
  const path = params2(params.id, new URL(req.url).searchParams.get("path"));
  const p = await getOwnedProject(params.id, user.id);
  const [f] = await db.select().from(projectFiles).where(and(eq(projectFiles.projectId, p.id), eq(projectFiles.path, path))).limit(1);
  if (!f) throw new HttpError(404, "File tidak ditemukan");
  return json({ file: f });
});

/** PUT — buat / edit file */
export const PUT = handler<{ id: string }>({ auth: "user" }, async ({ req, user, params }) => {
  const body = FileWriteSchema.parse(await req.json());
  const path = params2(params.id, body.path);
  const p = await getOwnedProject(params.id, user.id);
  await writeProjectFiles(p.id, [{ path, content: body.content }], null);
  return json({ ok: true, path });
});

/** DELETE ?path= — hapus file (atau folder jika diakhiri "/") */
export const DELETE = handler<{ id: string }>({ auth: "user" }, async ({ req, user, params }) => {
  const raw = new URL(req.url).searchParams.get("path");
  const path = params2(params.id, raw);
  const p = await getOwnedProject(params.id, user.id);
  if (raw?.endsWith("/")) {
    const all = await db.select({ path: projectFiles.path }).from(projectFiles).where(eq(projectFiles.projectId, p.id));
    await deleteProjectFiles(p.id, all.map((f) => f.path).filter((x) => x.startsWith(path + "/")));
  } else await deleteProjectFiles(p.id, [path]);
  return json({ ok: true });
});
