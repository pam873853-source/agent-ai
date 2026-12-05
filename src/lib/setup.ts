/**
 * Pemeriksaan konfigurasi minimum (tanpa akses database, aman dipakai di proxy).
 * Aplikasi tetap bisa di-deploy sebelum env diisi; fitur yang butuh database
 * akan menampilkan halaman /setup alih-alih error 500.
 */
export type EnvCheck = { name: string; ok: boolean; hint: string; required: boolean };

export function envChecks(): EnvCheck[] {
  const e = process.env;
  const secret = e.AUTH_SECRET ?? "";
  return [
    { name: "DATABASE_URL", ok: !!e.DATABASE_URL, required: true, hint: "Connection string PostgreSQL (Neon, pooled, ?sslmode=require)" },
    { name: "AUTH_SECRET", ok: secret.length >= 32, required: true, hint: "Teks acak minimal 32 karakter (openssl rand -base64 48)" },
    { name: "ENCRYPTION_KEY", ok: (e.ENCRYPTION_KEY ?? "").length >= 32, required: true, hint: "Kunci enkripsi API key (AES-256-GCM), minimal 32 karakter — beda dari AUTH_SECRET" },
    { name: "ADMIN_USERNAME", ok: !!e.ADMIN_USERNAME, required: false, hint: "Username admin pertama, mis. OLPI STORE" },
    { name: "ADMIN_INITIAL_PASSWORD", ok: !!e.ADMIN_INITIAL_PASSWORD, required: false, hint: "Password awal admin (wajib diganti saat login pertama)" },
    { name: "APP_URL", ok: !!e.APP_URL, required: false, hint: "URL publik aplikasi, mis. https://nama.vercel.app" },
  ];
}

export function missingRequiredEnv(): string[] {
  return envChecks().filter((c) => c.required && !c.ok).map((c) => c.name);
}

export function isSetupComplete() {
  return missingRequiredEnv().length === 0;
}
