import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { conversations, messages } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";

async function own(id: string, userId: string) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "Tidak ditemukan");
  const [c] = await db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, userId))).limit(1);
  if (!c) throw new HttpError(404, "Percakapan tidak ditemukan");
  return c;
}

export const GET = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  const c = await own(params.id, user.id);
  const msgs = await db.select().from(messages).where(eq(messages.conversationId, c.id)).orderBy(asc(messages.createdAt));
  return json({ conversation: c, messages: msgs });
});

export const PATCH = handler<{ id: string }>({ auth: "user" }, async ({ req, user, params }) => {
  const c = await own(params.id, user.id);
  const { title } = z.object({ title: z.string().trim().min(1).max(80) }).parse(await req.json());
  const [u] = await db.update(conversations).set({ title }).where(eq(conversations.id, c.id)).returning();
  return json({ conversation: u });
});

export const DELETE = handler<{ id: string }>({ auth: "user" }, async ({ user, params }) => {
  const c = await own(params.id, user.id);
  await db.delete(conversations).where(eq(conversations.id, c.id));
  return json({ ok: true });
});
