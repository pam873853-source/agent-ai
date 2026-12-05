import { handler, HttpError } from "@/lib/api";
import { ChatSchema } from "@/lib/validation";
import { runTurn } from "@/agents/orchestrator";
import type { RunEvent } from "@/agents/communication";
import { ensureBootstrap } from "@/lib/bootstrap";

export const maxDuration = 300;

/** POST /api/chat — menjalankan orkestrator dan men-stream event (SSE) ke klien. */
export const POST = handler({ auth: "user", rate: { limit: 30, windowSec: 300, key: "chat" } }, async ({ req, user }) => {
  await ensureBootstrap();
  const body = ChatSchema.parse(await req.json());
  if (!body.regenerate && !body.message.trim() && !body.attachmentIds.length) throw new HttpError(422, "Pesan tidak boleh kosong.");
  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: RunEvent) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {
          closed = true; // klien terputus — proses tetap berjalan & tersimpan di DB
        }
      };
      const ping = setInterval(() => emit({ type: "event", agentId: null, text: "" } as RunEvent), 15000);
      try {
        await runTurn({ user, conversationId: body.conversationId, text: body.message, attachmentIds: body.attachmentIds, agentMode: body.agentMode, regenerate: body.regenerate, emit });
      } catch (e) {
        console.error("[chat]", e);
        emit({ type: "error", message: (e as Error).message || "Terjadi kesalahan" });
        emit({ type: "done" });
      } finally {
        clearInterval(ping);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {}
        }
      }
    },
    cancel() {
      closed = true;
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" },
  });
});
