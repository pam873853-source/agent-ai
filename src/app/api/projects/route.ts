import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectFiles, projects } from "@/lib/schema";
import { handler, json } from "@/lib/api";
import { createProject } from "@/lib/projects";
import { ProjectCreateSchema } from "@/lib/validation";

export const GET = handler({ auth: "user" }, async ({ user }) => {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      description: projects.description,
      source: projects.source,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      fileCount: sql<number>`(select count(*)::int from ${projectFiles} where ${projectFiles.projectId} = ${projects.id})`,
      totalSize: sql<number>`(select coalesce(sum(${projectFiles.size}),0)::int from ${projectFiles} where ${projectFiles.projectId} = ${projects.id})`,
    })
    .from(projects)
    .where(eq(projects.userId, user.id))
    .orderBy(desc(projects.updatedAt));
  return json({ projects: rows });
});

export const POST = handler({ auth: "user" }, async ({ req, user }) => {
  const body = ProjectCreateSchema.parse(await req.json());
  const p = await createProject(user.id, body.name, body.description, "manual");
  return json({ project: p }, 201);
});
