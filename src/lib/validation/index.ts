import { z } from "zod";

export const username = z
  .string()
  .trim()
  .min(3, "Username minimal 3 karakter")
  .max(32, "Username maksimal 32 karakter")
  .regex(/^[a-zA-Z0-9_. -]+$/, "Username hanya boleh huruf, angka, spasi, titik, _ dan -");
export const email = z.string().trim().toLowerCase().email("Email tidak valid").max(160);
export const password = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(128)
  .regex(/[a-zA-Z]/, "Password harus mengandung huruf")
  .regex(/[0-9]/, "Password harus mengandung angka");

export const RegisterSchema = z.object({ username, email, name: z.string().trim().max(80).optional().default(""), password });
export const LoginSchema = z.object({ login: z.string().trim().min(1, "Username/email wajib diisi").max(160), password: z.string().min(1, "Password wajib diisi").max(128) });
export const ForgotSchema = z.object({ email });
export const ResetSchema = z.object({ token: z.string().min(20).max(200), password });
export const ChangePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
export const ProfileSchema = z.object({ name: z.string().trim().max(80) });

export const AGENT_MODE = z.enum(["auto", "kelly", "raka", "liana", "misel", "bima", "dimas"]);
export const ChatSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  message: z.string().max(40_000).default(""),
  attachmentIds: z.array(z.string().uuid()).max(8).default([]),
  agentMode: AGENT_MODE.default("auto"),
  regenerate: z.boolean().optional(),
});

export const ProjectCreateSchema = z.object({ name: z.string().trim().min(1).max(80), description: z.string().max(500).default("") });
export const FileWriteSchema = z.object({ path: z.string().min(1).max(400), content: z.string().max(500_000) });

export const PROVIDER_IDS = ["anthropic", "openai", "gemini", "groq", "openrouter", "openai-compatible"] as const;
export const AgentUpdateSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  role: z.string().trim().min(1).max(80).optional(),
  description: z.string().max(600).optional(),
  enabled: z.boolean().optional(),
  provider: z.enum(PROVIDER_IDS).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  apiKeyEnv: z.string().trim().regex(/^[A-Z][A-Z0-9_]{1,63}$/, "Nama env var tidak valid").nullable().optional(),
  baseUrl: z.string().trim().url().startsWith("https://", "Base URL wajib https").nullable().optional().or(z.literal("").transform(() => null)),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(256).max(128_000).optional(),
  systemPrompt: z.string().min(10).max(20_000).optional(),
  timeoutMs: z.number().int().min(5_000).max(600_000).optional(),
  fallbackProvider: z.enum(PROVIDER_IDS).nullable().optional(),
  fallbackModel: z.string().trim().max(120).nullable().optional(),
});
export const AgentKeySchema = z.object({ apiKey: z.string().trim().min(10).max(400).nullable() });

export const UserAdminUpdateSchema = z.object({ role: z.enum(["USER", "ADMIN"]).optional(), isBlocked: z.boolean().optional() });
export const SystemUpdateSchema = z.object({
  system_status: z.enum(["ONLINE", "MAINTENANCE", "OFFLINE"]).optional(),
  maintenance_message: z.string().max(500).optional(),
  allow_registration: z.boolean().optional(),
  landing_hero_title: z.string().max(120).optional(),
  landing_hero_subtitle: z.string().max(400).optional(),
  max_upload_mb: z.number().int().min(1).max(50).optional(),
  qa_fix_loops: z.number().int().min(0).max(3).optional(),
});
