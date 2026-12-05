import { sql } from "drizzle-orm";
import { db } from "../db";

/**
 * Rate limiter fixed-window yang disimpan di PostgreSQL,
 * sehingga konsisten di semua instance serverless.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const res = await db.execute<{ count: number; window_start: Date }>(sql`
    INSERT INTO rate_limits (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSec}) THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSec}) THEN now() ELSE rate_limits.window_start END
    RETURNING count, window_start
  `);
  const row = res.rows[0];
  const count = Number(row?.count ?? 0);
  const resetAt = new Date(new Date(row?.window_start ?? Date.now()).getTime() + windowSec * 1000);
  return { ok: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}
