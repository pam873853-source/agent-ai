import type { NextRequest } from "next/server";

export function clientIp(req: Request | NextRequest) {
  const h = req.headers;
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Proteksi CSRF untuk endpoint yang mengubah data.
 * Cookie sesi memakai SameSite=Lax + HttpOnly, dan setiap request mutasi
 * wajib memiliki header Origin/Referer yang sama dengan host aplikasi.
 */
export function isSameOrigin(req: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    if (host && o.host === host) return true;
    const app = process.env.APP_URL ? new URL(process.env.APP_URL).host : null;
    return !!app && o.host === app;
  } catch {
    return false;
  }
}
