import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (pengganti middleware di Next 16): pemeriksaan cepat keberadaan cookie sesi
 * untuk route terproteksi. Validasi sesi sebenarnya (hash token di database,
 * role, status blokir, maintenance) dilakukan di server layout & route handler.
 */
const PROTECTED = ["/dashboard", "/workers", "/workspace", "/projects", "/files", "/history", "/settings", "/admin"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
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
  matcher: ["/dashboard/:path*", "/workers/:path*", "/workspace/:path*", "/projects/:path*", "/files/:path*", "/history/:path*", "/settings/:path*", "/admin/:path*"],
};
