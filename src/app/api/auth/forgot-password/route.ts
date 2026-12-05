import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { passwordResets, users } from "@/lib/schema";
import { handler, json } from "@/lib/api";
import { ForgotSchema } from "@/lib/validation";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { sendPasswordResetEmail } from "@/lib/email";

export const POST = handler({ auth: "none", allowMaintenance: true, rate: { limit: 5, windowSec: 900, key: "forgot" } }, async ({ req }) => {
  const { email } = ForgotSchema.parse(await req.json());
  const [u] = await db.select().from(users).where(sql`lower(${users.email}) = ${email}`).limit(1);
  let delivery: "email" | "log" | null = null;
  if (u && !u.isBlocked) {
    const token = randomToken(32);
    await db.insert(passwordResets).values({ userId: u.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) });
    const base = process.env.APP_URL || new URL(req.url).origin;
    delivery = await sendPasswordResetEmail(u.email, `${base}/reset-password?token=${token}`);
  }
  // respons sama untuk email terdaftar / tidak (anti user enumeration)
  return json({ ok: true, message: "Jika email terdaftar, tautan reset password telah dikirim (berlaku 30 menit).", ...(process.env.NODE_ENV !== "production" && delivery === "log" ? { devNote: "RESEND_API_KEY belum diatur — tautan reset dicetak di log server." } : {}) });
});
