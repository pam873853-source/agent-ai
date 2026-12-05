import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Koneksi Neon PostgreSQL via node-postgres Pool.
 * Gunakan connection string *pooled* Neon (pgbouncer) di production/Vercel.
 * Pool di-cache di globalThis agar tidak bocor saat hot-reload / reuse lambda.
 */
const g = globalThis as unknown as { __pgPool?: Pool; __db?: NodePgDatabase<typeof schema> };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur. Lihat .env.example");
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal || url.includes("sslmode=disable") ? undefined : { rejectUnauthorized: true },
  });
}

export function getDb() {
  if (!g.__db) {
    g.__pgPool = g.__pgPool ?? createPool();
    g.__db = drizzle(g.__pgPool, { schema });
  }
  return g.__db;
}

export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});

export { schema };
