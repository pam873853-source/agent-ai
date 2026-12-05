import "server-only";
import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { conversations, messages, uploadedFiles, type User } from "@/lib/schema";
import type { ChatImage, ChatMessage } from "@/lib/ai-providers";
import { getSetting } from "@/lib/settings";
import { readUpload } from "@/lib/storage/uploads";
import { AGENT_BY_ID, type AgentId } from "@/config/agents";
import { routeMessage } from "./router";
import { createTask, notify, postEvent, type Emit } from "./communication";
import { finishTask, startTask, type RunState, type WorkerInput, type WorkerResult } from "./workers/base";
import { runRaka } from "./workers/raka";
import { runLiana } from "./workers/liana";
import { runMisel } from "./workers/misel";
import { runBima } from "./workers/bima";
import { runDimas, type DimasResult } from "./workers/dimas";
import { planWithKelly, runKellyChat, runKellySummary } from "./workers/kelly";
import { loadAgent } from "./registry";

export type TurnInput = {
  user: User;
  conversationId?: string | null;
  text: string;
  attachmentIds?: string[];
  agentMode: "auto" | AgentId;
  regenerate?: boolean;
  emit: Emit;
};

const WORKERS: Record<Exclude<AgentId, "kelly">, (i: WorkerInput) => Promise<WorkerResult>> = {
  raka: runRaka,
  liana: runLiana,
  misel: runMisel,
  bima: runBima,
  dimas: runDimas,
};

async function runWorker(agentId: AgentId, input: WorkerInput) {
  if (agentId === "kelly") return runKellyChat(input);
  return WORKERS[agentId](input);
}

async function loadAttachments(userId: string, ids: string[]) {
  const images: ChatImage[] = [];
  const texts: string[] = [];
  let zipProjectId: string | null = null;
  const meta: { id: string; name: string; mime: string }[] = [];
  if (!ids.length) return { images, attachmentsText: "", zipProjectId, meta, kinds: new Set<string>() };
  const rows = await db
    .select({ id: uploadedFiles.id, kind: uploadedFiles.kind, name: uploadedFiles.originalName, mime: uploadedFiles.mime, projectId: uploadedFiles.projectId })
    .from(uploadedFiles)
    .where(and(eq(uploadedFiles.userId, userId), inArray(uploadedFiles.id, ids.slice(0, 8))));
  const kinds = new Set<string>();
  let budget = 60_000;
  for (const r of rows) {
    kinds.add(r.kind);
    meta.push({ id: r.id, name: r.name, mime: r.mime });
    if (r.kind === "zip") zipProjectId = r.projectId;
    else if (r.kind === "image" && images.length < 4) {
      const full = await readUpload(r.id);
      if (full?.data) images.push({ mime: r.mime, base64: Buffer.from(full.data).toString("base64") });
    } else if (r.kind === "code" || r.kind === "log") {
      const full = await readUpload(r.id);
      if (full?.data) {
        const content = Buffer.from(full.data).toString("utf8").slice(0, budget);
        budget -= content.length;
        texts.push(`--- FILE: ${r.name} ---\n${content}`);
      }
    }
  }
  return { images, attachmentsText: texts.join("\n\n"), zipProjectId, meta, kinds };
}

async function loadHistory(conversationId: string, beforeId?: string) {
  const rows = await db
    .select({ id: messages.id, role: messages.role, agentId: messages.agentId, content: messages.content, createdAt: messages.createdAt })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), inArray(messages.role, ["user", "assistant"])))
    .orderBy(desc(messages.createdAt))
    .limit(14);
  const out: ChatMessage[] = [];
  for (const r of rows.reverse()) {
    if (r.id === beforeId) break;
    const content = r.role === "assistant" ? `[${(r.agentId ?? "agent").toUpperCase()}]: ${r.content}` : r.content;
    out.push({ role: r.role as "user" | "assistant", content: content.slice(0, 6000) });
  }
  // provider mensyaratkan pesan pertama dari user & role bergantian
  while (out.length && out[0].role !== "user") out.shift();
  const merged: ChatMessage[] = [];
  for (const m of out) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.content}`;
    else merged.push({ ...m });
  }
  if (merged.length && merged[merged.length - 1].role === "user") merged.pop();
  return merged;
}

/** Satu giliran percakapan: routing → eksekusi agent nyata → kolaborasi → hasil. */
export async function runTurn(input: TurnInput) {
  const { user, emit } = input;
  let text = input.text.trim();

  // 1. Percakapan
  let conv = input.conversationId
    ? (await db.select().from(conversations).where(and(eq(conversations.id, input.conversationId), eq(conversations.userId, user.id))).limit(1))[0]
    : undefined;
  if (input.conversationId && !conv) throw new Error("Percakapan tidak ditemukan");
  if (!conv) {
    [conv] = await db.insert(conversations).values({ userId: user.id, title: text.slice(0, 60) || "Percakapan baru" }).returning();
  }

  // Regenerate: hapus respons setelah pesan user terakhir
  let attachmentIds = input.attachmentIds ?? [];
  if (input.regenerate) {
    const [lastUser] = await db
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, conv.id), eq(messages.role, "user")))
      .orderBy(desc(messages.createdAt))
      .limit(1);
    if (!lastUser) throw new Error("Tidak ada pesan untuk di-regenerate");
    await db.delete(messages).where(and(eq(messages.conversationId, conv.id), gt(messages.createdAt, lastUser.createdAt)));
    text = lastUser.content;
    attachmentIds = (lastUser.attachments ?? []).map((a) => a.id);
  }

  const att = await loadAttachments(user.id, attachmentIds);
  if (att.zipProjectId && att.zipProjectId !== conv.projectId) {
    await db.update(conversations).set({ projectId: att.zipProjectId }).where(eq(conversations.id, conv.id));
    conv.projectId = att.zipProjectId;
  }
  emit({ type: "conversation", id: conv.id, title: conv.title, projectId: conv.projectId });

  let userMsgId: string | undefined;
  if (!input.regenerate) {
    const [um] = await db.insert(messages).values({ conversationId: conv.id, role: "user", content: text, attachments: att.meta }).returning({ id: messages.id });
    userMsgId = um.id;
  }
  await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, conv.id));
  const history = await loadHistory(conv.id, userMsgId);

  const state: RunState = { userId: user.id, conversationId: conv.id, conversationTitle: conv.title, projectId: conv.projectId, emit };

  // 2. Routing
  const decision =
    input.agentMode === "auto"
      ? routeMessage(text, { hasZip: att.kinds.has("zip"), hasImage: att.kinds.has("image"), hasCode: att.kinds.has("code") || att.kinds.has("log") })
      : { mode: "single" as const, agentId: input.agentMode, reason: `Dipilih manual → ${input.agentMode.toUpperCase()}`, url: /(https?:\/\/[^\s<>"')]+)/i.exec(text)?.[1] };
  await postEvent(emit, conv.id, null, `Router: ${decision.reason}`, { kind: "route", ...decision });

  const base = { state, history, images: att.images, attachmentsText: att.attachmentsText };

  if (decision.mode === "single") {
    const task = await createTask({ userId: user.id, conversationId: conv.id, agentId: decision.agentId, assignedBy: input.agentMode === "auto" ? "router" : "user", title: text.slice(0, 120), instruction: text, projectId: state.projectId });
    const res = await runWorker(decision.agentId, { ...base, task, instruction: text, url: decision.url });
    if (res.ok && res.files.length) await notify(user.id, `${AGENT_BY_ID[decision.agentId].name} selesai`, `${res.files.length} file diperbarui`, "success", state.projectId ? `/projects/${state.projectId}` : undefined);
    emit({ type: "done" });
    return;
  }

  // 3. Pipeline kolaborasi multi-agent
  const kellyPlanTask = await createTask({ userId: user.id, conversationId: conv.id, agentId: "kelly", assignedBy: "router", title: "Menganalisis permintaan & membagi tugas", instruction: text });
  const kellyLoaded = await loadAgent("kelly");
  emit({ type: "status", agentId: "kelly", state: "thinking", label: "KELLY IS THINKING..." });
  if (kellyLoaded) await startTask(state, kellyPlanTask, kellyLoaded);
  const { plan, source, note } = await planWithKelly(user.id, text, kellyPlanTask.id);
  await finishTask(state, kellyPlanTask.id, "kelly", true, JSON.stringify(plan));
  if (source === "llm") {
    const [m] = await db.insert(messages).values({ conversationId: conv.id, role: "assistant", agentId: "kelly", content: plan.reply, meta: { plan: plan.steps, taskId: kellyPlanTask.id } }).returning({ id: messages.id });
    emit({ type: "message_start", agentId: "kelly", tempId: m.id });
    emit({ type: "delta", tempId: m.id, text: plan.reply });
    emit({ type: "message_end", tempId: m.id, messageId: m.id, agentId: "kelly", files: [] });
  } else {
    await postEvent(emit, conv.id, "kelly", `Rencana kerja dibuat oleh router berbasis aturan (KELLY/LLM tidak tersedia: ${note ?? "-"}).`, { kind: "plan-fallback" });
  }

  const tasks = [];
  for (const s of plan.steps) {
    const t = await createTask({ userId: user.id, conversationId: conv.id, agentId: s.agent, assignedBy: "kelly", parentTaskId: kellyPlanTask.id, title: s.title, instruction: s.instruction, projectId: state.projectId });
    tasks.push({ step: s, task: t });
    emit({ type: "task", task: { id: t.id, agentId: t.agentId, title: t.title, status: t.status, progress: 0 } });
  }
  await postEvent(emit, conv.id, "kelly", `KELLY membagi pekerjaan: ${plan.steps.map((s) => `${AGENT_BY_ID[s.agent].name} (${s.title})`).join(" → ")}`, { kind: "plan" });

  const results: { agent: AgentId; title: string; ok: boolean; files: string[]; excerpt: string; error?: string }[] = [];
  let designSpec = "";
  const fixLoops = await getSetting("qa_fix_loops");

  for (const { step, task } of tasks) {
    await postEvent(emit, conv.id, "kelly", `KELLY menugaskan ${AGENT_BY_ID[step.agent].name} untuk ${step.title.toLowerCase()}.`, { kind: "assign", taskId: task.id });
    const builtFiles = results.flatMap((r) => r.files);
    const handoff = [
      `Permintaan pengguna: ${text}`,
      designSpec && step.agent !== "misel" ? `SPESIFIKASI DESAIN DARI MISEL:\n${designSpec.slice(0, 14_000)}` : "",
      builtFiles.length ? `File yang sudah dibuat tim: ${[...new Set(builtFiles)].join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    const res = await runWorker(step.agent, { ...base, history: [], task, instruction: step.instruction, handoff });
    results.push({ agent: step.agent, title: step.title, ok: res.ok, files: res.files, excerpt: res.text.replace(/```[\s\S]*?```/g, "[kode]"), error: res.error });
    if (step.agent === "misel" && res.ok) designSpec = res.text;

    // Siklus QA: Dimas → Liana → Dimas
    if (step.agent === "dimas" && res.ok) {
      let qa = res as DimasResult;
      let loop = 0;
      while (qa.verdict === "FAIL" && qa.errors > 0 && loop < fixLoops) {
        loop++;
        await postEvent(emit, conv.id, "dimas", `DIMAS menemukan ${qa.errors} masalah dan mengirim laporan ke LIANA.`, { kind: "handoff" });
        const fixTask = await createTask({ userId: user.id, conversationId: conv.id, agentId: "liana", assignedBy: "dimas", parentTaskId: task.id, title: "Memperbaiki bug dari laporan QA", instruction: "Perbaiki semua bug CRITICAL/HIGH dari laporan QA DIMAS.", projectId: state.projectId });
        const fix = await runLiana({ ...base, history: [], task: fixTask, instruction: fixTask.instruction, handoff: `LAPORAN QA DIMAS:\n${qa.automated}\n\n${qa.text.slice(0, 8000)}` });
        results.push({ agent: "liana", title: fixTask.title, ok: fix.ok, files: fix.files, excerpt: fix.text.replace(/```[\s\S]*?```/g, "[kode]"), error: fix.error });
        if (!fix.ok) break;
        const retest = await createTask({ userId: user.id, conversationId: conv.id, agentId: "dimas", assignedBy: "liana", parentTaskId: fixTask.id, title: "Pengujian ulang setelah perbaikan", instruction: "Uji ulang proyek setelah perbaikan LIANA. Bandingkan dengan laporan sebelumnya.", projectId: state.projectId });
        await postEvent(emit, conv.id, "liana", "LIANA selesai memperbaiki. DIMAS melakukan pengujian ulang.", { kind: "handoff" });
        qa = await runDimas({ ...base, history: [], task: retest, instruction: retest.instruction, handoff: `Laporan sebelumnya: ${qa.errors} error.` });
        results.push({ agent: "dimas", title: retest.title, ok: qa.ok, files: [], excerpt: qa.text, error: qa.error });
      }
    }
  }

  // 4. Rangkuman Kelly
  const summaryTask = await createTask({ userId: user.id, conversationId: conv.id, agentId: "kelly", assignedBy: "system", parentTaskId: kellyPlanTask.id, title: "Menggabungkan hasil tim", instruction: text });
  const sum = await runKellySummary({ ...base, history: [], task: summaryTask, instruction: text }, results);
  if (!sum.ok) {
    const lines = results.map((r) => `- **${AGENT_BY_ID[r.agent].name}** — ${r.title}: ${r.ok ? "selesai" : `gagal (${r.error})`}${r.files.length ? ` · ${r.files.length} file` : ""}`);
    await postEvent(emit, conv.id, "kelly", `Ringkasan sistem (tanpa AI):\n${lines.join("\n")}`, { kind: "summary" });
  }
  const okCount = results.filter((r) => r.ok).length;
  await notify(user.id, "Kolaborasi tim selesai", `${okCount}/${results.length} tugas berhasil`, okCount === results.length ? "success" : "warning", state.projectId ? `/projects/${state.projectId}` : `/workspace?c=${conv.id}`);
  emit({ type: "done" });
}

export async function getConversationMessages(conversationId: string) {
  return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt));
}
