import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { conversations, messages, type AgentTask } from "@/lib/schema";
import type { ChatImage, ChatMessage } from "@/lib/ai-providers";
import { applyParsed, createProject, getProjectFiles, parseFileBlocks } from "@/lib/projects";
import { AGENT_BY_ID, type AgentId } from "@/config/agents";
import { callAgentLLM, NotConfiguredError } from "../llm";
import { loadAgent, type LoadedAgent } from "../registry";
import { logTask, postEvent, setAgentStatus, updateTask, type Emit } from "../communication";

export type RunState = {
  userId: string;
  conversationId: string;
  conversationTitle: string;
  projectId: string | null;
  emit: Emit;
};

export type WorkerInput = {
  state: RunState;
  task: AgentTask;
  instruction: string;
  history?: ChatMessage[];
  images?: ChatImage[];
  attachmentsText?: string;
  handoff?: string;
  url?: string;
};

export type WorkerResult = {
  ok: boolean;
  text: string;
  files: string[];
  meta?: Record<string, unknown>;
  error?: string;
};

export async function ensureProject(state: RunState) {
  if (state.projectId) return state.projectId;
  const p = await createProject(state.userId, state.conversationTitle.slice(0, 60) || "Proyek AI", "Dibuat otomatis oleh AGENT AI");
  state.projectId = p.id;
  await db.update(conversations).set({ projectId: p.id }).where(eq(conversations.id, state.conversationId));
  state.emit({ type: "project", projectId: p.id, name: p.name });
  return p.id;
}

export async function currentProjectFiles(state: RunState) {
  return state.projectId ? getProjectFiles(state.projectId) : [];
}

export function emitTask(state: RunState, t: AgentTask) {
  state.emit({ type: "task", task: { id: t.id, agentId: t.agentId, title: t.title, status: t.status, progress: t.progress, error: t.error } });
}

export async function startTask(state: RunState, task: AgentTask, loaded: LoadedAgent) {
  const t = await updateTask(task.id, { status: "RUNNING", progress: 10, startedAt: new Date(), attempts: task.attempts + 1, provider: loaded.config.provider, model: loaded.config.model });
  emitTask(state, t);
  await setAgentStatus(task.agentId, "THINKING", "THINKING", task.id);
  await logTask(task.id, task.agentId, `Task dimulai: ${task.title}`);
  return t;
}

export async function finishTask(state: RunState, taskId: string, agentId: string, ok: boolean, result: string, error?: string) {
  const t = await updateTask(taskId, {
    status: ok ? "COMPLETED" : "FAILED",
    progress: ok ? 100 : 0,
    result: result.slice(0, 200_000),
    error: error ?? null,
    completedAt: new Date(),
  });
  emitTask(state, t);
  await setAgentStatus(agentId, ok ? "IDLE" : "ERROR", ok ? "" : "ERROR", taskId);
  await logTask(taskId, agentId, ok ? "Task selesai" : `Task gagal: ${error}`, ok ? "info" : "error");
  if (!ok) setTimeout(() => void setAgentStatus(agentId, "IDLE", "", taskId).catch(() => {}), 8000);
}

/**
 * Eksekusi standar task LLM: status real-time, streaming ke chat, simpan pesan,
 * simpan file hasil ke proyek, update task & log. Semua status berasal dari proses nyata.
 */
export async function runLLMTask(
  input: WorkerInput,
  opts: { system?: string; userContent: string; saveFiles?: boolean; preface?: string; maxTokens?: number },
): Promise<WorkerResult> {
  const { state, task } = input;
  const agentId = task.agentId as AgentId;
  const seed = AGENT_BY_ID[agentId];
  const loaded = await loadAgent(agentId);
  if (!loaded) return { ok: false, text: "", files: [], error: "Agent tidak ditemukan" };
  if (!loaded.agent.enabled) {
    const msg = `${seed.name} sedang dinonaktifkan oleh admin.`;
    await updateTask(task.id, { status: "FAILED", error: msg, completedAt: new Date() });
    await postEvent(state.emit, state.conversationId, agentId, msg, { kind: "error" });
    return { ok: false, text: "", files: [], error: msg };
  }
  await startTask(state, task, loaded);
  state.emit({ type: "status", agentId, state: "thinking", label: `${seed.name} sedang berpikir...` });

  const tempId = randomUUID();
  let started = false;
  let full = opts.preface ?? "";
  let chunks = 0;
  try {
    const res = await callAgentLLM({
      loaded,
      userId: state.userId,
      taskId: task.id,
      system: opts.system,
      maxTokens: opts.maxTokens,
      messages: [...(input.history ?? []), { role: "user", content: opts.userContent, images: input.images }],
      onAttempt: async (a) => {
        if (a.attempt > 1 || a.isFallback)
          await logTask(task.id, agentId, `${a.isFallback ? "Fallback ke" : "Retry"} ${a.provider}/${a.model} (percobaan ${a.attempt})`, "warn");
        if (a.isFallback) state.emit({ type: "event", agentId, text: `${seed.name} beralih ke provider cadangan ${a.provider}.` });
      },
      onText: (t) => {
        if (!started) {
          started = true;
          state.emit({ type: "message_start", agentId, tempId });
          if (opts.preface) state.emit({ type: "delta", tempId, text: opts.preface });
          state.emit({ type: "status", agentId, state: "typing", label: seed.workingLabel });
          void setAgentStatus(agentId, "WORKING", seed.activity, task.id);
          void updateTask(task.id, { progress: 40 });
        }
        full += t;
        state.emit({ type: "delta", tempId, text: t });
        if (++chunks % 80 === 0) void updateTask(task.id, { progress: Math.min(90, 40 + Math.floor(chunks / 20)) });
      },
    });

    let files: string[] = [];
    if (opts.saveFiles !== false) {
      const parsed = parseFileBlocks(res.text);
      if (parsed.files.length || parsed.deletes.length) {
        state.emit({ type: "status", agentId, state: "working", label: `${seed.name} menyimpan ${parsed.files.length} file...` });
        const pid = await ensureProject(state);
        await applyParsed(pid, parsed, agentId);
        files = parsed.files.map((f) => f.path);
        await logTask(task.id, agentId, `Menulis ${files.length} file, menghapus ${parsed.deletes.length} file`);
      }
    }
    const meta = { provider: res.provider, model: res.model, taskId: task.id, files, usage: { input: res.inputTokens, output: res.outputTokens }, fallback: res.usedFallback, projectId: state.projectId };
    const [m] = await db.insert(messages).values({ conversationId: state.conversationId, role: "assistant", agentId, content: full, meta }).returning({ id: messages.id });
    state.emit({ type: "message_end", tempId, messageId: m.id, agentId, files, meta });
    await finishTask(state, task.id, agentId, true, full);
    state.emit({ type: "status", agentId, state: "done", label: `${seed.name} selesai` });
    return { ok: true, text: full, files, meta };
  } catch (e) {
    const msg = e instanceof NotConfiguredError ? e.message : `${seed.name} gagal: ${(e as Error).message}`;
    if (started) {
      const [m] = await db
        .insert(messages)
        .values({ conversationId: state.conversationId, role: "assistant", agentId, content: full + "\n\n> Respons terputus sebelum selesai.", meta: { error: msg, taskId: task.id } })
        .returning({ id: messages.id });
      state.emit({ type: "message_end", tempId, messageId: m.id, agentId, files: [], meta: { error: msg } });
    }
    await finishTask(state, task.id, agentId, false, full, msg);
    await postEvent(state.emit, state.conversationId, agentId, msg, { kind: "error", notConfigured: e instanceof NotConfiguredError });
    state.emit({ type: "status", agentId, state: "error", label: msg });
    return { ok: false, text: full, files: [], error: msg };
  }
}
