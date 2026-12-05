import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agentConfigs } from "@/lib/schema";
import { handler, json, HttpError } from "@/lib/api";
import { AgentKeySchema } from "@/lib/validation";
import { encryptSecret } from "@/lib/security/crypto";
import { adminLog } from "@/lib/admin";
import { loadAgent } from "@/agents/registry";
import { isClaudeLocked } from "@/config/agents";

/**
 * Simpan API key khusus agent. Key dienkripsi AES-256-GCM sebelum disimpan,
 * tidak pernah dikembalikan ke browser, dan hanya 4 karakter terakhir yang ditampilkan.
 * Kirim { apiKey: null } untuk menghapus.
 */
export const PUT = handler<{ id: string }>({ auth: "admin", rate: { limit: 20, windowSec: 600 } }, async ({ req, user, params, ip }) => {
  if (!(await loadAgent(params.id))) throw new HttpError(404, "Agent tidak ditemukan");
  const { apiKey } = AgentKeySchema.parse(await req.json());
  if (apiKey && isClaudeLocked(params.id)) throw new HttpError(400, "BIMA tidak memakai API key khusus. Atur ANTHROPIC_API_KEY (Claude) di environment variable.");
  await db
    .update(agentConfigs)
    .set({ apiKeyEncrypted: apiKey ? encryptSecret(apiKey) : null, apiKeyLast4: apiKey ? apiKey.slice(-4) : null, connectionStatus: "UNKNOWN", updatedAt: new Date() })
    .where(eq(agentConfigs.agentId, params.id));
  await adminLog(user.id, apiKey ? "agent.key.set" : "agent.key.clear", params.id, {}, ip);
  return json({ ok: true, last4: apiKey ? apiKey.slice(-4) : null });
});
