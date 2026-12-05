import { json } from "@/lib/api";
import { getSetting } from "@/lib/settings";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { missingRequiredEnv } from "@/lib/setup";

/** Status sistem publik + health check database. */
export async function GET() {
  const started = Date.now();
  const missing = missingRequiredEnv();
  if (missing.length) return json({ status: "SETUP", message: "Aplikasi belum dikonfigurasi.", database: "not_configured", missing }, 503);
  try {
    await db.execute(sql`select 1`);
    const [status, message] = await Promise.all([getSetting("system_status"), getSetting("maintenance_message")]);
    return json({ status, message, database: "ok", latencyMs: Date.now() - started });
  } catch {
    return json({ status: "OFFLINE", message: "Database tidak dapat dihubungi.", database: "error" }, 503);
  }
}
