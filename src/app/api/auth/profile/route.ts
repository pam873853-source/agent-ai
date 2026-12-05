import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { handler, json } from "@/lib/api";
import { ProfileSchema } from "@/lib/validation";
import { toSafeUser } from "@/lib/auth";

export const PATCH = handler({ auth: "user", allowMaintenance: true }, async ({ req, user }) => {
  const body = ProfileSchema.parse(await req.json());
  const [u] = await db.update(users).set({ name: body.name, updatedAt: new Date() }).where(eq(users.id, user.id)).returning();
  return json({ user: toSafeUser(u) });
});
