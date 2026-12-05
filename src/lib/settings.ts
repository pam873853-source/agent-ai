import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { systemSettings } from "./schema";

export type SystemStatus = "ONLINE" | "MAINTENANCE" | "OFFLINE";

export const DEFAULT_SETTINGS = {
  system_status: "ONLINE" as SystemStatus,
  maintenance_message: "Kami sedang melakukan pemeliharaan sistem. Silakan kembali beberapa saat lagi.",
  allow_registration: true,
  landing_hero_title: "Meet Your 6 AI Workers.",
  landing_hero_subtitle:
    "Enam pekerja AI dengan kemampuan berbeda yang bekerja bersama untuk membangun, memperbaiki, mendesain, dan menguji proyek digital Anda.",
  max_upload_mb: 4,
  qa_fix_loops: 1,
};
export type SettingKey = keyof typeof DEFAULT_SETTINGS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof DEFAULT_SETTINGS)[K]> {
  const rows = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
  return (rows[0]?.value as (typeof DEFAULT_SETTINGS)[K]) ?? DEFAULT_SETTINGS[key];
}

export async function getAllSettings() {
  const rows = await db.select().from(systemSettings);
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out as typeof DEFAULT_SETTINGS;
}

export async function setSetting<K extends SettingKey>(key: K, value: (typeof DEFAULT_SETTINGS)[K], by?: string) {
  await db
    .insert(systemSettings)
    .values({ key, value: value as unknown as object, updatedBy: by })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: value as unknown as object, updatedBy: by, updatedAt: new Date() },
    });
}

export function getSystemStatus() {
  return getSetting("system_status");
}
