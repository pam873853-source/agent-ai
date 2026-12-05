import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  // Izinkan deploy pertama tanpa database: build tetap jalan, aplikasi menampilkan /setup.
  console.warn("\n[migrate] DATABASE_URL belum diatur — migrasi DILEWATI.\n          Isi DATABASE_URL lalu deploy ulang untuk membuat tabel.\n");
  process.exit(0);
}
const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: true } });
await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
console.log("Migrasi selesai");
await pool.end();
