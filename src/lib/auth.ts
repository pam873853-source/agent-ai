import "server-only";
import { cookies } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "./db";
import { sessions, users, type User } from "./schema";
import { randomToken, sha256 } from "./security/crypto";

export const SESSION_COOKIE = "agentai_session";
const SESSION_TTL_DAYS = 14;

export type SafeUser = Pick<
  User,
  "id" | "username" | "email" | "name" | "role" | "mustChangePassword" | "createdAt" | "lastLoginAt"
>;

export function toSafeUser(u: User): SafeUser {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    name: u.name,
    role: u.role,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 864e5);
  await db.insert(sessions).values({
    userId,
    tokenHash: sha256(token),
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent?.slice(0, 300),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/** Membaca sesi dari cookie HttpOnly dan memvalidasinya di database. */
export async function getSession(): Promise<{ user: User; sessionId: string } | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({ s: sessions, u: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || row.u.isBlocked) return null;
  // perbarui lastSeen paling sering tiap 5 menit
  if (Date.now() - new Date(row.s.lastSeenAt).getTime() > 5 * 60_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.s.id));
  }
  return { user: row.u, sessionId: row.s.id };
}

export async function getCurrentUser() {
  return (await getSession())?.user ?? null;
}

export async function findUserByLogin(login: string) {
  const v = login.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(sql`lower(${users.username}) = ${v} OR lower(${users.email}) = ${v}`)
    .limit(1);
  return rows[0] ?? null;
}
