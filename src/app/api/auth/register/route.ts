import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { createSession, toSafeUser } from "@/lib/auth";
import { hashPassword } from "@/lib/security/password";
import { RegisterSchema } from "@/lib/validation";
import { getSetting } from "@/lib/settings";
import { ensureBootstrap } from "@/lib/bootstrap";

export const POST = handler({ auth: "none", rate: { limit: 5, windowSec: 600, key: "register" } }, async ({ req, ip }) => {
  await ensureBootstrap();
  if (!(await getSetting("allow_registration"))) throw new HttpError(403, "Pendaftaran sedang ditutup oleh admin.");
  const body = RegisterSchema.parse(await req.json());
  const exists = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${body.username.toLowerCase()} OR lower(${users.email}) = ${body.email}`)
    .limit(1);
  if (exists.length) throw new HttpError(409, "Username atau email sudah terdaftar.");
  const [u] = await db
    .insert(users)
    .values({ username: body.username, email: body.email, name: body.name || body.username, passwordHash: await hashPassword(body.password), lastLoginAt: new Date() })
    .returning();
  await createSession(u.id, { ip, userAgent: req.headers.get("user-agent") ?? undefined });
  return json({ user: toSafeUser(u) }, 201);
});
