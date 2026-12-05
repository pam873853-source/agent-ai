import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { passwordResets, users } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { ResetSchema } from "@/lib/validation";
import { sha256 } from "@/lib/security/crypto";
import { hashPassword } from "@/lib/security/password";
import { destroyAllSessions } from "@/lib/auth";

export const POST = handler({ auth: "none", allowMaintenance: true, rate: { limit: 10, windowSec: 900, key: "reset" } }, async ({ req }) => {
  const { token, password } = ResetSchema.parse(await req.json());
  const [r] = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, sha256(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
    .limit(1);
  if (!r) throw new HttpError(400, "Tautan reset tidak valid atau sudah kedaluwarsa.");
  await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, r.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, r.id));
  await destroyAllSessions(r.userId);
  return json({ ok: true });
});
