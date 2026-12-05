import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { agentTasks, sessions, users } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { UserAdminUpdateSchema } from "@/lib/validation";
import { adminLog } from "@/lib/admin";

async function target(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Tidak ditemukan");
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) throw new HttpError(404, "Pengguna tidak ditemukan");
  return u;
}

async function adminCount() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(sql`${users.role} = 'ADMIN' and not ${users.isBlocked}`);
  return r.n;
}

export const GET = handler<{ id: string }>({ auth: "admin" }, async ({ params }) => {
  const u = await target(params.id);
  const tasks = await db.select({ id: agentTasks.id, agentId: agentTasks.agentId, title: agentTasks.title, status: agentTasks.status, createdAt: agentTasks.createdAt }).from(agentTasks).where(eq(agentTasks.userId, u.id)).orderBy(desc(agentTasks.createdAt)).limit(30);
  return json({ user: { id: u.id, username: u.username, email: u.email, role: u.role, isBlocked: u.isBlocked, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt }, tasks });
});

export const PATCH = handler<{ id: string }>({ auth: "admin" }, async ({ req, user, params, ip }) => {
  const u = await target(params.id);
  const body = UserAdminUpdateSchema.parse(await req.json());
  if (u.id === user.id && (body.isBlocked || body.role === "USER")) throw new HttpError(400, "Anda tidak dapat memblokir/menurunkan role akun sendiri.");
  if (u.role === "ADMIN" && (body.isBlocked || body.role === "USER") && (await adminCount()) <= 1) throw new HttpError(400, "Minimal harus ada satu admin aktif.");
  await db.update(users).set({ ...body, updatedAt: new Date() }).where(eq(users.id, u.id));
  if (body.isBlocked) await db.delete(sessions).where(eq(sessions.userId, u.id)); // logout paksa real-time
  await adminLog(user.id, "user.update", u.id, { ...body, username: u.username }, ip);
  return json({ ok: true });
});

export const DELETE = handler<{ id: string }>({ auth: "admin" }, async ({ user, params, ip }) => {
  const u = await target(params.id);
  if (u.id === user.id) throw new HttpError(400, "Tidak dapat menghapus akun sendiri.");
  if (u.role === "ADMIN" && (await adminCount()) <= 1) throw new HttpError(400, "Minimal harus ada satu admin aktif.");
  await db.delete(users).where(eq(users.id, u.id));
  await adminLog(user.id, "user.delete", u.id, { username: u.username, email: u.email }, ip);
  return json({ ok: true });
});
