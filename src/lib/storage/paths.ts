/** Normalisasi path file proyek & cegah path traversal / ZIP Slip. Return null jika tidak aman. */
export function sanitizeRelPath(raw: string): string | null {
  if (!raw) return null;
  let p = raw.replace(/\\/g, "/").trim();
  if (/^[a-zA-Z]:/.test(p) || p.startsWith("/") || p.startsWith("~")) return null;
  if (p.includes("\0")) return null;
  const parts: string[] = [];
  for (const seg of p.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") return null;
    if (seg.length > 120) return null;
    parts.push(seg);
  }
  p = parts.join("/");
  if (!p || p.length > 400 || parts.length > 20) return null;
  return p;
}

const TEXT_EXT = new Set(
  "js jsx ts tsx mjs cjs json html htm css scss sass less md mdx txt py php rb go rs java kt swift c h cpp hpp cs vue svelte astro yml yaml toml ini env example xml svg sql sh bat ps1 prisma graphql gql lock log conf cfg gitignore dockerfile editorconfig".split(
    " ",
  ),
);

export function isTextPath(p: string) {
  const base = p.split("/").pop()!.toLowerCase();
  if (["dockerfile", "makefile", "procfile", ".gitignore", ".env.example", ".npmrc", ".prettierrc", ".eslintrc"].includes(base))
    return true;
  const ext = base.includes(".") ? base.split(".").pop()! : "";
  return TEXT_EXT.has(ext);
}

export const IGNORED_DIRS = ["node_modules", ".git", ".next", "dist", "build", "vendor", "__pycache__", ".venv", "venv", ".turbo", ".vercel", "coverage"];

export function isIgnored(p: string) {
  return p.split("/").some((s) => IGNORED_DIRS.includes(s)) || /(^|\/)\.env(\.local|\.production|\.development)?$/.test(p);
}

export function langFromPath(p: string) {
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = { js: "javascript", jsx: "jsx", ts: "typescript", tsx: "tsx", py: "python", md: "markdown", yml: "yaml", htm: "html", sh: "bash" };
  return map[ext] ?? ext;
}
