import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { getOwnedProject, getProjectFiles, toTree } from "@/lib/projects";

function check(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Tidak ditemukan");
}

export const GET = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  check(params.id);
  const p = await getOwnedProject(params.id, user.id);
  const files = await getProjectFiles(p.id);
  return json({ project: p, files: files.map(({ content, ...f }) => ({ ...f, lines: content.split("\n").length })), tree: toTree(files.map((f) => f.path)) });
});

export const PATCH = handler<{ id: string }>({ auth: "user" }, async ({ req, user, params }) => {
  check(params.id);
  const p = await getOwnedProject(params.id, user.id);
  const body = z.object({ name: z.string().trim().min(1).max(80).optional(), description: z.string().max(500).optional() }).parse(await req.json());
  const [u] = await db.update(projects).set({ ...body, updatedAt: new Date() }).where(eq(projects.id, p.id)).returning();
  return json({ project: u });
});

export const DELETE = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  check(params.id);
  const p = await getOwnedProject(params.id, user.id);
  await db.delete(projects).where(eq(projects.id, p.id));
  return json({ ok: true });
});
