import { safeFetch } from "../security/ssrf";
import { analyzeHtml, type Issue } from "./html";

/** Pengujian website publik: status, performa dasar, header keamanan, HTML, dan link. */
export async function testUrl(rawUrl: string) {
  const res = await safeFetch(rawUrl, { timeoutMs: 15000, maxBytes: 3_000_000 });
  const issues: Issue[] = [];
  const file = res.finalUrl;
  if (res.status >= 400) issues.push({ file, severity: "CRITICAL", rule: "http-status", message: `Halaman mengembalikan HTTP ${res.status}.` });
  if (res.ttfbMs > 1800) issues.push({ file, severity: "MEDIUM", rule: "slow-response", message: `Waktu respons ${res.ttfbMs} ms (> 1800 ms).` });
  if (res.bytes > 1_500_000) issues.push({ file, severity: "MEDIUM", rule: "page-weight", message: `Ukuran HTML ${(res.bytes / 1024).toFixed(0)} KB terlalu besar.` });
  const h = res.headers;
  const secHeaders: Record<string, string> = {
    "strict-transport-security": "HSTS",
    "content-security-policy": "CSP",
    "x-content-type-options": "X-Content-Type-Options",
    "x-frame-options": "X-Frame-Options / frame-ancestors",
    "referrer-policy": "Referrer-Policy",
  };
  const missingHeaders = Object.entries(secHeaders).filter(([k]) => !h[k] && !(k === "x-frame-options" && /frame-ancestors/.test(h["content-security-policy"] ?? "")));
  for (const [, label] of missingHeaders) issues.push({ file, severity: "LOW", rule: "security-header", message: `Header keamanan ${label} tidak ada.` });
  if (!res.finalUrl.startsWith("https://")) issues.push({ file, severity: "HIGH", rule: "https", message: "Website tidak memakai HTTPS." });
  const html = analyzeHtml(file, res.body);
  issues.push(...html.issues);

  // Cek hingga 12 link internal
  const origin = new URL(res.finalUrl).origin;
  const links = new Set<string>();
  for (const m of res.body.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1], res.finalUrl);
      if (u.origin === origin && u.href !== res.finalUrl) links.add(u.href.split("#")[0]);
    } catch {}
    if (links.size >= 12) break;
  }
  const linkResults: { url: string; status: number | string }[] = [];
  await Promise.all(
    [...links].map(async (l) => {
      try {
        const r = await safeFetch(l, { timeoutMs: 8000, maxBytes: 200_000 });
        linkResults.push({ url: l, status: r.status });
        if (r.status >= 400) issues.push({ file: l, severity: "HIGH", rule: "broken-link", message: `Link internal mengembalikan HTTP ${r.status}.` });
      } catch (e) {
        linkResults.push({ url: l, status: (e as Error).message });
      }
    }),
  );
  const title = /<title>([^<]*)<\/title>/i.exec(res.body)?.[1]?.trim() ?? "";
  const metaDesc = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i.exec(res.body)?.[1];
  if (!metaDesc) issues.push({ file, severity: "LOW", rule: "seo-description", message: "Meta description tidak ada (SEO)." });
  const errors = issues.filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH").length;
  return {
    url: res.finalUrl,
    status: res.status,
    ttfbMs: res.ttfbMs,
    bytes: res.bytes,
    title,
    stats: html.stats,
    linkResults,
    issues,
    errors,
    warnings: issues.length - errors,
  };
}

export function formatUrlReport(r: Awaited<ReturnType<typeof testUrl>>) {
  return [
    `URL: ${r.url}`,
    `HTTP status: ${r.status} | Waktu respons: ${r.ttfbMs} ms | Ukuran HTML: ${(r.bytes / 1024).toFixed(1)} KB | Title: "${r.title}"`,
    `Elemen: ${r.stats.buttons} tombol, ${r.stats.links} link, ${r.stats.forms} form, ${r.stats.inputs} input, ${r.stats.images} gambar, ${r.stats.scripts} script`,
    `Link internal dicek: ${r.linkResults.length} (${r.linkResults.filter((l) => typeof l.status === "number" && l.status < 400).length} OK)`,
    `Temuan: ${r.errors} error, ${r.warnings} peringatan`,
    ...r.issues.slice(0, 80).map((i) => `- [${i.severity}] ${i.rule}${i.line ? ` (baris ${i.line})` : ""}: ${i.message}`),
    "Catatan: Pengujian dilakukan via HTTP fetch + analisis HTML di server (JavaScript halaman tidak dieksekusi; untuk uji browser penuh jalankan suite Playwright).",
  ].join("\n");
}
