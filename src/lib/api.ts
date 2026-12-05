import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "./auth";
import type { User } from "./schema";
import { getSystemStatus } from "./settings";
import { isSameOrigin, clientIp } from "./security/request";
import { rateLimit } from "./security/rate-limit";
import { missingRequiredEnv } from "./setup";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export function json(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

type Ctx<P> = { req: Request; user: User; params: P; ip: string };
type Opts = {
  auth?: "user" | "admin" | "none";
  /** default false: endpoint diblokir (503) untuk non-admin saat MAINTENANCE/OFFLINE */
  allowMaintenance?: boolean;
  /** izinkan user yang wajib ganti password (default false) */
  allowPasswordChange?: boolean;
  rate?: { limit: number; windowSec: number; key?: string };
};

/**
 * Pembungkus Route Handler: autentikasi, RBAC, CSRF, maintenance gate,
 * rate limit, dan error handling yang konsisten.
 */
export function handler<P = Record<string, string>>(
  opts: Opts,
  fn: (ctx: Ctx<P>) => Promise<Response>,
) {
  return async (req: Request, routeCtx: { params: Promise<P> }) => {
    const ip = clientIp(req);
    try {
      const missing = missingRequiredEnv();
      if (missing.length) return json({ error: `Aplikasi belum dikonfigurasi. Atur environment variable: ${missing.join(", ")}.`, code: "SETUP_REQUIRED", missing }, 503);
      if (!isSameOrigin(req)) throw new HttpError(403, "Permintaan lintas origin ditolak (CSRF).", "CSRF");
      let user: User | null = null;
      if (opts.auth !== "none") {
        const s = await getSession();
        if (!s) throw new HttpError(401, "Silakan login terlebih dahulu.", "UNAUTHENTICATED");
        user = s.user;
        if (opts.auth === "admin" && user.role !== "ADMIN") throw new HttpError(403, "Khusus admin.", "FORBIDDEN");
        if (user.mustChangePassword && !opts.allowPasswordChange)
          throw new HttpError(403, "Anda wajib mengganti password terlebih dahulu.", "PASSWORD_CHANGE_REQUIRED");
      }
      if (!opts.allowMaintenance && user?.role !== "ADMIN") {
        const status = await getSystemStatus();
        if (status !== "ONLINE")
          throw new HttpError(503, status === "MAINTENANCE" ? "Sistem sedang maintenance." : "Sistem sedang offline.", status);
      }
      if (opts.rate) {
        const key = `${opts.rate.key ?? new URL(req.url).pathname}:${user?.id ?? ip}`;
        const r = await rateLimit(key, opts.rate.limit, opts.rate.windowSec);
        if (!r.ok) throw new HttpError(429, "Terlalu banyak permintaan. Coba lagi sebentar.", "RATE_LIMITED");
      }
      const params = (await routeCtx?.params) ?? ({} as P);
      return await fn({ req, user: user as User, params, ip });
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      if (e instanceof ZodError)
        return json({ error: e.issues[0]?.message ?? "Input tidak valid", issues: e.issues }, 422);
      console.error("[api]", new URL(req.url).pathname, e);
      return json({ error: "Terjadi kesalahan pada server." }, 500);
    }
  };
}
