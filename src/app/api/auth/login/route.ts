import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { createSession, findUserByLogin, toSafeUser } from "@/lib/auth";
import { dummyVerify, verifyPassword } from "@/lib/security/password";
import { rateLimit } from "@/lib/security/rate-limit";
import { LoginSchema } from "@/lib/validation";
import { ensureBootstrap } from "@/lib/bootstrap";
import { getSystemStatus } from "@/lib/settings";

export const POST = handler({ auth: "none", allowMaintenance: true, rate: { limit: 20, windowSec: 600, key: "login-ip" } }, async ({ req, ip }) => {
  await ensureBootstrap();
  const body = LoginSchema.parse(await req.json());
  const adminOnly = new URL(req.url).searchParams.get("scope") === "admin";
  // batas per akun untuk mencegah brute force terdistribusi
  const perAccount = await rateLimit(`login-acct:${body.login.toLowerCase()}`, 8, 900);
  if (!perAccount.ok) throw new HttpError(429, "Terlalu banyak percobaan login untuk akun ini. Coba lagi dalam 15 menit.");
  const user = await findUserByLogin(body.login);
  const ok = user ? await verifyPassword(user.passwordHash, body.password) : await dummyVerify(body.password);
  if (!user || !ok) throw new HttpError(401, "Username/email atau password salah.");
  if (user.isBlocked) throw new HttpError(403, "Akun Anda diblokir. Hubungi admin.");
  if (adminOnly && user.role !== "ADMIN") throw new HttpError(403, "Akun ini tidak memiliki akses admin.");
  const status = await getSystemStatus();
  if (status !== "ONLINE" && user.role !== "ADMIN") throw new HttpError(503, status === "MAINTENANCE" ? "Sistem sedang maintenance." : "Sistem sedang offline.", status);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id, { ip, userAgent: req.headers.get("user-agent") ?? undefined });
  return json({ user: toSafeUser(user) });
});
