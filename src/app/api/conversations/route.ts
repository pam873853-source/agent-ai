import { desc, eq, ilike, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { conversations } from "@/lib/schema";
import { handler, json } from "@/lib/api";

export const GET = handler({ auth: "user" }, async ({ req, user }) => {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 100);
  const rows = await db
    .select()
    .from(conversations)
    .where(q ? and(eq(conversations.userId, user.id), ilike(conversations.title, `%${q}%`)) : eq(conversations.userId, user.id))
    .orderBy(desc(conversations.updatedAt))
    .limit(100);
  return json({ conversations: rows });
});
