import type { AgentId } from "@/config/agents";

export type RouteDecision = {
  mode: "single" | "pipeline";
  agentId: AgentId;
  reason: string;
  url?: string;
};

const RULES: { agent: AgentId; patterns: RegExp[]; label: string }[] = [
  {
    agent: "liana",
    label: "perbaikan bug / debugging",
    patterns: [/\b(perbaiki|fix|debug|bug|error|eror|galat|exception|traceback|stack ?trace|tidak (jalan|berfungsi|bisa)|gak (jalan|bisa)|crash|undefined is not|cannot read|syntaxerror|typeerror|referenceerror|500 internal)\b/i],
  },
  {
    agent: "dimas",
    label: "pengujian / QA",
    patterns: [/\b(uji|tes|test|testing|qa|quality|cek website|periksa website|audit|lighthouse|playwright|responsif(itas)?\s+check)\b/i],
  },
  {
    agent: "misel",
    label: "desain UI/UX",
    patterns: [/\b(desain|design|ui\/?ux|ui|ux|mockup|wireframe|layout|palet|warna|tipografi|figma|karakter 3d|logo|tampilan|prototype visual)\b/i],
  },
  {
    agent: "bima",
    label: "backend / API / database",
    patterns: [/\b(rest ?api|api|endpoint|backend|database|db|postgres|sql|prisma|drizzle|crud|auth(entikasi)?|login system|session|middleware|server|upload file|neon)\b/i],
  },
  {
    agent: "raka",
    label: "frontend / kode",
    patterns: [/\b(html|css|javascript|js|react|next\.?js|komponen|component|halaman|frontend|landing page|tailwind|kode|coding|script)\b/i],
  },
];

const BUILD_WHOLE = /\b(buat(kan)?|bikin(kan)?|bangun(kan)?|build|create|generate)\b[\s\S]{0,40}\b(website|web ?app|aplikasi|app|toko online|e-?commerce|platform|sistem|portal|dashboard lengkap|proyek)\b/i;

/**
 * Router berbasis aturan (deterministik). Dipakai sebagai lapisan pertama;
 * untuk permintaan proyek besar, KELLY (LLM) membuat rencana kerja detail.
 */
export function routeMessage(text: string, opts: { hasZip?: boolean; hasImage?: boolean; hasCode?: boolean } = {}): RouteDecision {
  const t = text.toLowerCase();
  const url = /(https?:\/\/[^\s<>"')]+)/i.exec(text)?.[1];

  if (opts.hasZip && !/\b(uji|tes|test|qa)\b/i.test(t)) return { mode: "single", agentId: "liana", reason: "Proyek ZIP diunggah → LIANA menganalisis & memperbaiki" };
  if (url && /\b(uji|tes|test|cek|periksa|audit|analisis|qa)\b/i.test(t)) return { mode: "single", agentId: "dimas", reason: "Pengujian URL website → DIMAS", url };

  // Permintaan membangun proyek utuh → kolaborasi penuh
  const scores = RULES.map((r) => ({ r, n: r.patterns.reduce((s, p) => s + (t.match(new RegExp(p.source, "gi"))?.length ?? 0), 0) }));
  const fixFirst = scores.find((s) => s.r.agent === "liana")!.n > 0;
  if (BUILD_WHOLE.test(t) && !fixFirst) return { mode: "pipeline", agentId: "kelly", reason: "Permintaan membangun proyek lengkap → KELLY membagi tugas ke tim" };

  if (opts.hasImage && /\b(desain|design|ui|ux|tampilan|layout|analisis)\b/i.test(t)) return { mode: "single", agentId: "misel", reason: "Analisis screenshot desain → MISEL" };
  if (opts.hasImage && fixFirst) return { mode: "single", agentId: "liana", reason: "Screenshot error → LIANA" };
  if (opts.hasCode && !scores.some((s) => s.n > 0)) return { mode: "single", agentId: "liana", reason: "File kode dilampirkan → LIANA memeriksa" };

  const best = scores.filter((s) => s.n > 0).sort((a, b) => b.n - a.n || RULES.indexOf(a.r) - RULES.indexOf(b.r))[0];
  if (best) return { mode: "single", agentId: best.r.agent, reason: `Terdeteksi ${best.r.label} → ${best.r.agent.toUpperCase()}`, url };
  return { mode: "single", agentId: "kelly", reason: "Percakapan umum → KELLY" };
}
