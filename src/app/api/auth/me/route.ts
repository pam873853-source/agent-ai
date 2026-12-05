import { handler, json } from "@/lib/api";
import { getSession, toSafeUser } from "@/lib/auth";

export const GET = handler({ auth: "none", allowMaintenance: true }, async () => {
  const s = await getSession();
  return json({ user: s ? toSafeUser(s.user) : null });
});
