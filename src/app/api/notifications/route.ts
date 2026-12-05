import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { handler, json } from "@/lib/api";

export const GET = handler({ auth: "user", allowMaintenance: true }, async ({ user }) => {
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(30);
  return json({ notifications: rows });
});

export const POST = handler({ auth: "user", allowMaintenance: true }, async ({ user }) => {
  await db.update(notifications).set({ read: true }).where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
  return json({ ok: true });
});
