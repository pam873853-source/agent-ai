import { desc, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, agentTasks, sessions } from "@/lib/schema";
import { handler, json } from "@/lib/api";

export const GET = handler({ auth: "admin" }, async ({ req }) => {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 80);
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      name: users.name,
      role: users.role,
      isBlocked: users.isBlocked,
      mustChangePassword: users.mustChangePassword,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      tasks: sql<number>`(select count(*)::int from ${agentTasks} where ${agentTasks.userId} = ${users.id})`,
      activeSessions: sql<number>`(select count(*)::int from ${sessions} where ${sessions.userId} = ${users.id} and ${sessions.expiresAt} > now())`,
    })
    .from(users)
    .where(q ? or(ilike(users.username, `%${q}%`), ilike(users.email, `%${q}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(200);
  return json({ users: rows });
});
