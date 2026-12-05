import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminLogs, apiUsage, users } from "@/lib/schema";
import { handler, json } from "@/lib/api";

export const GET = handler({ auth: "admin" }, async () => {
  const [admin, apiErrors, recentUsage] = await Promise.all([
    db.select({ id: adminLogs.id, action: adminLogs.action, target: adminLogs.target, details: adminLogs.details, ip: adminLogs.ip, createdAt: adminLogs.createdAt, admin: users.username }).from(adminLogs).leftJoin(users, eq(users.id, adminLogs.adminId)).orderBy(desc(adminLogs.createdAt)).limit(100),
    db.select().from(apiUsage).where(eq(apiUsage.success, false)).orderBy(desc(apiUsage.createdAt)).limit(100),
    db.select().from(apiUsage).orderBy(desc(apiUsage.createdAt)).limit(100),
  ]);
  return json({ adminLogs: admin, apiErrors, recentUsage });
});
