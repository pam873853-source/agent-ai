import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentTasks, agents, notifications } from "@/lib/schema";
import { getSession } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { reapStaleTasks } from "@/agents/communication";
import { isSetupComplete } from "@/lib/setup";

export const maxDuration = 60;

/**
 * GET /api/events — Server-Sent Events untuk status real-time:
 * status sistem (maintenance), status 6 agent, task berjalan, notifikasi, validitas sesi.
 * Data dibaca dari PostgreSQL tiap 2 detik dan hanya dikirim saat berubah.
 * Koneksi ditutup setelah ~50 dtk (batas serverless); EventSource otomatis reconnect.
 */
export async function GET(req: Request) {
  const enc = new TextEncoder();
  if (!isSetupComplete()) {
    // Satu snapshot jujur lalu tutup; klien mencoba lagi setelah 60 dtk.
    const body = `retry: 60000\nevent: snapshot\ndata: ${JSON.stringify({ system: { status: "SETUP", message: "Aplikasi belum dikonfigurasi (DATABASE_URL / AUTH_SECRET / ENCRYPTION_KEY)." }, agents: [], user: null })}\n\n`;
    return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
  }
  const session = await getSession();
  const userId = session?.user.id ?? null;
  let last = "";
  let alive = true;
  req.signal.addEventListener("abort", () => (alive = false));

  const snapshot = async () => {
    const [status, message, agentRows] = await Promise.all([
      getSetting("system_status"),
      getSetting("maintenance_message"),
      db.select({ id: agents.id, name: agents.name, status: agents.status, activity: agents.activity, enabled: agents.enabled, currentTaskId: agents.currentTaskId }).from(agents).orderBy(asc(agents.order)),
    ]);
    let user: Record<string, unknown> | null = null;
    if (userId) {
      const still = await getSession();
      const [unread] = await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
      const running = await db
        .select({ id: agentTasks.id, agentId: agentTasks.agentId, title: agentTasks.title, status: agentTasks.status, progress: agentTasks.progress })
        .from(agentTasks)
        .where(and(eq(agentTasks.userId, userId), sql`${agentTasks.status} in ('QUEUED','RUNNING')`))
        .orderBy(desc(agentTasks.createdAt))
        .limit(20);
      const [latest] = await db.select({ id: notifications.id, title: notifications.title, body: notifications.body, type: notifications.type }).from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(1);
      user = { sessionValid: !!still, unread: unread?.n ?? 0, running, latestNotification: latest ?? null };
    }
    return { system: { status, message }, agents: agentRows, user, ts: undefined as unknown };
  };

  const stream = new ReadableStream({
    async start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          alive = false;
        }
      };
      send("retry: 2000\n\n");
      const started = Date.now();
      let tick = 0;
      while (alive && Date.now() - started < 50_000) {
        try {
          if (tick % 15 === 0) await reapStaleTasks();
          const snap = await snapshot();
          const s = JSON.stringify(snap);
          if (s !== last) {
            last = s;
            send(`event: snapshot\ndata: ${s}\n\n`);
          } else if (tick % 10 === 0) send(": keep-alive\n\n");
        } catch (e) {
          send(`event: error\ndata: ${JSON.stringify({ message: (e as Error).message })}\n\n`);
        }
        tick++;
        await new Promise((r) => setTimeout(r, 2000));
      }
      try {
        controller.close();
      } catch {}
    },
    cancel() {
      alive = false;
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" } });
}
