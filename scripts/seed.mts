import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/lib/schema.ts";
import { seedCore } from "../src/lib/seed-core.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.warn("[seed] DATABASE_URL belum diatur — seed DILEWATI.");
  process.exit(0);
}
const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: true } });
const res = await seedCore(drizzle(pool, { schema }));
console.log("Seed selesai. 6 agent siap.", res.adminCreated ? `Admin "${process.env.ADMIN_USERNAME}" dibuat (wajib ganti password saat login pertama).` : "Admin sudah ada / env admin kosong.");
await pool.end();
