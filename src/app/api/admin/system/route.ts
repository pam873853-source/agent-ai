import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { getAllSettings, setSetting, type SettingKey } from "@/lib/settings";
import { SystemUpdateSchema } from "@/lib/validation";
import { adminLog } from "@/lib/admin";
import { notifications, users } from "@/lib/schema";

export const GET = handler({ auth: "admin" }, async () => {
  const settings = await getAllSettings();
  const started = Date.now();
  const v = await db.execute<{ version: string; size: string }>(sql`select version() as version, pg_size_pretty(pg_database_size(current_database())) as size`);
  const tables = await db.execute<{ table: string; rows: number }>(sql`select relname as table, n_live_tup::int as rows from pg_stat_user_tables order by relname`);
  return json({
    settings,
    database: { ok: true, latencyMs: Date.now() - started, version: v.rows[0]?.version, size: v.rows[0]?.size, tables: tables.rows, host: (() => { try { return new URL(process.env.DATABASE_URL!).host; } catch { return "-"; } })() },
    runtime: { node: process.version, env: process.env.NODE_ENV, storage: process.env.STORAGE_PATH ? "disk" : "database" },
  });
});

/** Update pengaturan sistem, termasuk MAINTENANCE MODE (berlaku langsung di semua API). */
export const PATCH = handler({ auth: "admin" }, async ({ req, user, ip }) => {
  const body = SystemUpdateSchema.parse(await req.json());
  const before = await getAllSettings();
  for (const [k, v] of Object.entries(body)) if (v !== undefined) await setSetting(k as SettingKey, v as never, user.id);
  if (body.system_status && body.system_status !== before.system_status) {
    await adminLog(user.id, "system.status", body.system_status, { from: before.system_status }, ip);
    if (body.system_status !== "ONLINE") {
      // notifikasi ke semua pengguna non-admin
      await db.execute(sql`insert into ${notifications} (user_id, title, body, type) select id, ${`Sistem ${body.system_status}`}, ${body.maintenance_message ?? before.maintenance_message}, 'warning' from ${users} where role = 'USER'`);
    }
  } else await adminLog(user.id, "system.settings", null, body, ip);
  return json({ settings: await getAllSettings() });
});
