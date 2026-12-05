"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Plug, Save, KeyRound, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { api } from "@/lib/client";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Badge, Button, Card, Input, Label, Select, Textarea } from "@/components/ui";
import type { AdminAgent, ProviderInfo } from "./types";

type TestResult = { provider: string; model: string; ok: boolean; latencyMs?: number; reply?: string; error?: string; isFallback: boolean };

export function connTone(s: string) {
  return s === "CONNECTED" ? "ok" : s === "FAILED" ? "err" : s === "NOT_CONFIGURED" ? "warn" : "neutral";
}

export function AgentEditor({ data, providers, onChange, defaultOpen }: { data: AdminAgent; providers: Record<string, ProviderInfo>; onChange: () => void; defaultOpen?: boolean }) {
  const { agent, config } = data;
  const [open, setOpen] = useState(!!defaultOpen);
  const [f, setF] = useState({
    name: agent.name, role: agent.role, description: agent.description, enabled: agent.enabled,
    provider: config.provider, model: config.model, apiKeyEnv: config.apiKeyEnv ?? "", baseUrl: config.baseUrl ?? "",
    temperature: config.temperature, maxTokens: config.maxTokens, systemPrompt: config.systemPrompt, timeoutMs: config.timeoutMs,
    fallbackProvider: config.fallbackProvider ?? "", fallbackModel: config.fallbackModel ?? "",
  });
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const notConfigured = !config.configured;
  const locked = !!config.claudeLocked;

  async function save() {
    setSaving(true);
    try {
      await api(`/api/admin/agents/${agent.id}`, {
        method: "PATCH",
        json: { ...f, apiKeyEnv: f.apiKeyEnv.trim() || null, baseUrl: f.baseUrl.trim() || null, fallbackProvider: f.fallbackProvider || null, fallbackModel: f.fallbackModel.trim() || null, temperature: Number(f.temperature), maxTokens: Number(f.maxTokens), timeoutMs: Number(f.timeoutMs) },
      });
      toast.success(`${f.name} disimpan`);
      onChange();
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  }
  async function saveKey(remove = false) {
    if (!remove && key.trim().length < 10) return toast.error("API key terlalu pendek");
    if (remove && !confirm("Hapus API key khusus agent ini?")) return;
    try {
      await api(`/api/admin/agents/${agent.id}/key`, { method: "PUT", json: { apiKey: remove ? null : key.trim() } });
      setKey("");
      toast.success(remove ? "API key dihapus" : "API key disimpan terenkripsi (AES-256-GCM)");
      onChange();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function test() {
    setTesting(true);
    setResults(null);
    try {
      const r = await api<{ status: string; results: TestResult[] }>(`/api/admin/agents/${agent.id}/test`, { method: "POST" });
      setResults(r.results);
      r.status === "CONNECTED" ? toast.success(`${agent.name}: CONNECTED`) : toast.error(`${agent.name}: ${r.status.replace("_", " ")}`);
      onChange();
    } catch (e) { toast.error((e as Error).message); } finally { setTesting(false); }
  }
  const models = providers[f.provider]?.models ?? [];
  const fbModels = f.fallbackProvider ? providers[f.fallbackProvider]?.models ?? [] : [];

  return (
    <Card className="overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-white/[0.02]" aria-expanded={open}>
        <AgentAvatar id={agent.id} size={40} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">{agent.name} {!agent.enabled && <Badge>NONAKTIF</Badge>}</p>
          <p className="truncate text-xs text-muted">{agent.role} · <span className="font-mono">{config.provider}/{config.model}</span></p>
        </div>
        {notConfigured ? <Badge tone="warn">NOT CONFIGURED</Badge> : <Badge tone={connTone(config.connectionStatus)}>{config.connectionStatus === "UNKNOWN" ? "BELUM DITES" : config.connectionStatus}</Badge>}
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-5 border-t border-line p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div><Label>Nama</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="md:col-span-2"><Label>Role</Label><Input value={f.role} onChange={(e) => set("role", e.target.value)} /></div>
            <div className="md:col-span-3"><Label>Deskripsi</Label><Textarea rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            <div><Label hint={locked ? "Dikunci: Claude" : undefined}>Provider</Label><Select disabled={locked} value={f.provider} onChange={(e) => { set("provider", e.target.value); set("model", providers[e.target.value]?.defaultModel ?? ""); }}>{Object.entries(providers).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}</Select></div>
            <div><Label hint="Bisa diketik bebas">Model</Label><Input list={`m-${agent.id}`} value={f.model} onChange={(e) => set("model", e.target.value)} /><datalist id={`m-${agent.id}`}>{models.map((m) => <option key={m} value={m} />)}</datalist></div>
            <div><Label hint="0–2">Temperature</Label><Input type="number" step="0.1" min={0} max={2} value={f.temperature} onChange={(e) => set("temperature", Number(e.target.value))} /></div>
            <div><Label>Max tokens</Label><Input type="number" min={256} max={128000} value={f.maxTokens} onChange={(e) => set("maxTokens", Number(e.target.value))} /></div>
            <div><Label hint="ms">Timeout</Label><Input type="number" min={5000} step={1000} value={f.timeoutMs} onChange={(e) => set("timeoutMs", Number(e.target.value))} /></div>
            <div><Label>Fallback provider</Label><Select disabled={locked} value={f.fallbackProvider} onChange={(e) => { set("fallbackProvider", e.target.value); set("fallbackModel", providers[e.target.value]?.defaultModel ?? ""); }}><option value="">— Tidak ada —</option>{Object.entries(providers).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}</Select></div>
            <div><Label>Fallback model</Label><Input list={`fm-${agent.id}`} value={f.fallbackModel} disabled={!f.fallbackProvider} onChange={(e) => set("fallbackModel", e.target.value)} /><datalist id={`fm-${agent.id}`}>{fbModels.map((m) => <option key={m} value={m} />)}</datalist></div>
            <div className="flex items-end"><label className="flex h-10 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={f.enabled} onChange={(e) => set("enabled", e.target.checked)} className="h-4 w-4 accent-white" /> Agent aktif</label></div>
            {!locked && <><div className="md:col-span-2"><Label hint="Opsional, mis. OPENROUTER_API_KEY_RAKA">Nama env var API key</Label><Input value={f.apiKeyEnv} onChange={(e) => set("apiKeyEnv", e.target.value.toUpperCase())} placeholder={providers[f.provider]?.env} /></div>
            <div className="md:col-span-2"><Label hint="Opsional, https">Base URL kustom</Label><Input value={f.baseUrl} onChange={(e) => set("baseUrl", e.target.value)} placeholder="https://…" /></div></>}
          </div>
          <div><Label>System prompt</Label><Textarea rows={8} value={f.systemPrompt} onChange={(e) => set("systemPrompt", e.target.value)} className="font-mono text-xs" /></div>

          {locked ? (
            <div className="rounded-xl border border-line bg-sidebar p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium"><KeyRound className="h-4 w-4" /> API key Claude (bersama)</p>
              <p className="text-xs leading-relaxed text-muted">
                {agent.name} tidak memakai API key sendiri. Agent ini selalu memakai Anthropic Claude dengan environment variable <span className="font-mono text-fg">ANTHROPIC_API_KEY</span> —
                status: <span className={config.primaryKeySource ? "text-lime-200" : "text-amber-200"}>{config.primaryKeySource ? "TERSEDIA" : "NOT CONFIGURED"}</span>. Atur di Vercel → Environment Variables lalu redeploy.
              </p>
            </div>
          ) : (
          <div className="rounded-xl border border-line bg-sidebar p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium"><KeyRound className="h-4 w-4" /> API key khusus agent</p>
            <p className="mb-3 text-xs text-muted">
              Sumber key aktif: <span className="font-mono text-neutral-300">{config.primaryKeySource ?? "tidak ada"}</span>
              {config.hasAgentKey && config.apiKeyLast4 && <> · tersimpan ••••{config.apiKeyLast4}</>}
              {config.fallbackProvider && <> · fallback {config.fallbackConfigured ? "siap" : "belum ada key"}</>}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={config.hasAgentKey ? "Masukkan key baru untuk mengganti" : "Tempel API key — dienkripsi di server, tidak ditampilkan lagi"} />
              <Button onClick={() => saveKey(false)} disabled={!key}>Simpan key</Button>
              {config.hasAgentKey && <Button variant="danger" onClick={() => saveKey(true)} aria-label="Hapus key"><Trash2 className="h-4 w-4" /></Button>}
            </div>
          </div>
          )}

          {(results || config.lastError) && (
            <div className="space-y-1.5 rounded-xl border border-line p-3 text-xs">
              {results?.map((r, i) => (
                <p key={i} className="flex items-start gap-2">
                  {r.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-200" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-300" />}
                  <span><span className="font-mono">{r.isFallback ? "[fallback] " : ""}{r.provider}/{r.model}</span>{r.latencyMs !== undefined && <span className="text-faint"> · {r.latencyMs} ms</span>} — {r.ok ? <span className="text-lime-200">balasan: “{r.reply}”</span> : <span className="text-red-200">{r.error}</span>}</span>
                </p>
              ))}
              {!results && config.lastError && <p className="text-red-200">Error terakhir: {config.lastError}</p>}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={test} loading={testing}><Plug className="h-4 w-4" /> Test Connection</Button>
            <Button variant="primary" onClick={save} loading={saving}><Save className="h-4 w-4" /> Simpan konfigurasi</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
