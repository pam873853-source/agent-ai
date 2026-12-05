import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { ChangePasswordSchema } from "@/lib/validation";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { createSession, destroyAllSessions } from "@/lib/auth";

export const POST = handler({ auth: "user", allowMaintenance: true, allowPasswordChange: true, rate: { limit: 10, windowSec: 900 } }, async ({ req, user, ip }) => {
  const body = ChangePasswordSchema.parse(await req.json());
  if (!(await verifyPassword(user.passwordHash, body.currentPassword))) throw new HttpError(400, "Password saat ini salah.");
  if (body.currentPassword === body.newPassword) throw new HttpError(400, "Password baru harus berbeda.");
  await db.update(users).set({ passwordHash: await hashPassword(body.newPassword), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, user.id));
  await destroyAllSessions(user.id);
  await createSession(user.id, { ip, userAgent: req.headers.get("user-agent") ?? undefined });
  return json({ ok: true });
});
