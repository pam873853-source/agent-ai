import { z } from "zod";
import { handler, HttpError } from "@/lib/api";
import { getOwnedProject, getProjectFiles } from "@/lib/projects";
import { buildZip } from "@/lib/storage/zip";

export const GET = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  if (!z.string().uuid().safeParse(params.id).success) throw new HttpError(404, "Tidak ditemukan");
  const p = await getOwnedProject(params.id, user.id);
  const files = await getProjectFiles(p.id);
  if (!files.length) throw new HttpError(400, "Proyek belum memiliki file.");
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  const zip = buildZip(slug, files);
  return new Response(Buffer.from(zip), {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${slug}.zip"`, "cache-control": "no-store" },
  });
});
