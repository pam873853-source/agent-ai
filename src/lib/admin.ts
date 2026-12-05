import "server-only";
import { db } from "./db";
import { adminLogs } from "./schema";

export async function adminLog(adminId: string, action: string, target: string | null, details: Record<string, unknown> = {}, ip?: string) {
  await db.insert(adminLogs).values({ adminId, action, target, details, ip });
}
