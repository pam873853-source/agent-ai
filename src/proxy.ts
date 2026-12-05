import { NextResponse, type NextRequest } from "next/server";
import { missingRequiredEnv } from "@/lib/setup";

/**
 * Proxy (pengganti middleware di Next 16): pemeriksaan cepat keberadaan cookie sesi
 * untuk route terproteksi. Validasi sesi sebenarnya (hash token di database,
 * role, status blokir, maintenance) dilakukan di server layout & route handler.
 */
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password", "/change-password"];
const PROTECTED = ["/dashboard", "/workers", "/workspace", "/projects", "/files", "/history", "/settings", "/admin"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // Belum ada DATABASE_URL / AUTH_SECRET / ENCRYPTION_KEY → semua halaman aplikasi & auth diarahkan ke /setup
  if (missingRequiredEnv().length && AUTH_PAGES.concat(PROTECTED).some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = req.nextUrl.clone();
    url.pathname = "/setup";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (AUTH_PAGES.some((p) => pathname === p)) return NextResponse.next();
  if (pathname.startsWith("/admin/login")) return NextResponse.next();
  const needs = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!needs) return NextResponse.next();
  if (req.cookies.get("agentai_session")?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = pathname.startsWith("/admin") ? "/admin/login" : "/login";
  url.search = pathname.startsWith("/admin") ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/login", "/register", "/forgot-password", "/reset-password", "/change-password", "/dashboard/:path*", "/workers/:path*", "/workspace/:path*", "/projects/:path*", "/files/:path*", "/history/:path*", "/settings/:path*", "/admin/:path*"],
};
