import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { agentTasks, taskLogs } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";

export const GET = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  if (!z.string().uuid().safeParse(params.id).success) throw new HttpError(404, "Tidak ditemukan");
  const [t] = await db.select().from(agentTasks).where(and(eq(agentTasks.id, params.id), eq(agentTasks.userId, user.id))).limit(1);
  if (!t) throw new HttpError(404, "Task tidak ditemukan");
  const logs = await db.select().from(taskLogs).where(eq(taskLogs.taskId, t.id)).orderBy(asc(taskLogs.createdAt));
  return json({ task: t, logs });
});
