import { handler, json } from "@/lib/api";
import { destroyAllSessions, destroySession, getSession } from "@/lib/auth";

/** POST /api/auth/logout — body opsional { all: true } untuk keluar dari semua perangkat. */
export const POST = handler({ auth: "none", allowMaintenance: true }, async ({ req }) => {
  const body = (await req.json().catch(() => ({}))) as { all?: unknown };
  if (body.all === true) {
    const s = await getSession();
    if (s) await destroyAllSessions(s.user.id);
  }
  await destroySession();
  return json({ ok: true });
});
