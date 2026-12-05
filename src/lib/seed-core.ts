import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { hash } from "@node-rs/argon2";
import * as schema from "./schema";
import { AGENT_SEEDS, CLAUDE_LOCKED_AGENTS, PROVIDERS } from "../config/agents";

/**
 * Seed idempoten: 6 agent + konfigurasi default + admin bootstrap.
 * Admin dibuat dari ADMIN_USERNAME & ADMIN_INITIAL_PASSWORD (env) hanya jika
 * belum ada admin. Password di-hash Argon2id dan wajib diganti saat login pertama.
 */
export async function seedCore(db: NodePgDatabase<typeof schema>) {
  for (const [i, a] of AGENT_SEEDS.entries()) {
    await db
      .insert(schema.agents)
      .values({ id: a.id, name: a.name, role: a.role, description: a.description, skills: a.skills, order: i })
      .onConflictDoNothing();
    await db
      .insert(schema.agentConfigs)
      .values({
        agentId: a.id,
        provider: a.provider,
        model: PROVIDERS[a.provider].defaultModel,
        apiKeyEnv: a.apiKeyEnv,
        temperature: a.temperature,
        maxTokens: a.maxTokens,
        systemPrompt: a.systemPrompt,
        fallbackProvider: a.fallbackProvider,
        fallbackModel: a.fallbackProvider ? PROVIDERS[a.fallbackProvider].defaultModel : null,
      })
      .onConflictDoNothing();
  }
  // BIMA memakai API key Claude bersama: bersihkan key/env khusus agent dari deploy lama.
  for (const id of CLAUDE_LOCKED_AGENTS) {
    await db.execute(sql`update agent_configs set provider = 'anthropic', api_key_env = 'ANTHROPIC_API_KEY', api_key_encrypted = null, api_key_last4 = null, base_url = null, fallback_provider = null, fallback_model = null,
      model = case when provider = 'anthropic' then model else ${PROVIDERS.anthropic.defaultModel} end where agent_id = ${id}`);
  }
  const admins = await db.select({ id: schema.users.id }).from(schema.users).where(sql`${schema.users.role} = 'ADMIN'`).limit(1);
  let adminCreated = false;
  if (!admins.length) {
    const username = process.env.ADMIN_USERNAME?.trim();
    const pw = process.env.ADMIN_INITIAL_PASSWORD;
    if (username && pw) {
      await db
        .insert(schema.users)
        .values({
          username,
          email: (process.env.ADMIN_EMAIL || "admin@agent-ai.local").toLowerCase(),
          name: username,
          role: "ADMIN",
          mustChangePassword: true,
          passwordHash: await hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 }),
        })
        .onConflictDoNothing();
      adminCreated = true;
    }
  }
  return { adminCreated };
}
