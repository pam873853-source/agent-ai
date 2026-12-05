import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { uploadedFiles } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { readUpload } from "@/lib/storage/uploads";

async function own(id: string, userId: string) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Tidak ditemukan");
  const [f] = await db.select({ id: uploadedFiles.id }).from(uploadedFiles).where(and(eq(uploadedFiles.id, id), eq(uploadedFiles.userId, userId))).limit(1);
  if (!f) throw new HttpError(404, "File tidak ditemukan");
}

export const GET = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  await own(params.id, user.id);
  const f = await readUpload(params.id);
  if (!f?.data) throw new HttpError(404, "File tidak ditemukan");
  const safeMime = f.kind === "image" ? f.mime : f.kind === "zip" ? "application/zip" : "text/plain; charset=utf-8";
  return new Response(Buffer.from(f.data), {
    headers: { "content-type": safeMime, "content-disposition": `${f.kind === "image" ? "inline" : "attachment"}; filename="${f.originalName.replace(/"/g, "")}"`, "x-content-type-options": "nosniff", "cache-control": "private, max-age=300" },
  });
});

export const DELETE = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  await own(params.id, user.id);
  await db.delete(uploadedFiles).where(eq(uploadedFiles.id, params.id));
  return json({ ok: true });
});
