export type Issue = {
  file: string;
  line?: number;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  rule: string;
  message: string;
};

function lineOf(src: string, idx: number) {
  return src.slice(0, idx).split("\n").length;
}

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

/** Analisis HTML statis: struktur, aksesibilitas, tombol, link, form. */
export function analyzeHtml(file: string, html: string, opts: { existingPaths?: Set<string> } = {}) {
  const issues: Issue[] = [];
  const stats = { buttons: 0, links: 0, forms: 0, images: 0, inputs: 0, scripts: 0, stylesheets: 0 };
  const lower = html.toLowerCase();
  const isFullDoc = lower.includes("<html");
  if (isFullDoc) {
    if (!lower.trimStart().startsWith("<!doctype html")) issues.push({ file, severity: "LOW", rule: "doctype", message: "<!DOCTYPE html> tidak ditemukan di awal dokumen." });
    if (!/<html[^>]*\slang=/i.test(html)) issues.push({ file, severity: "LOW", rule: "html-lang", message: "Atribut lang pada <html> tidak ada (aksesibilitas)." });
    if (!/<title>[^<]+<\/title>/i.test(html)) issues.push({ file, severity: "MEDIUM", rule: "title", message: "Tag <title> kosong atau tidak ada." });
    if (!/<meta[^>]+name=["']viewport["']/i.test(html)) issues.push({ file, severity: "HIGH", rule: "viewport", message: "Meta viewport tidak ada — halaman tidak responsif di mobile." });
  }
  // gambar tanpa alt
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    stats.images++;
    if (!/\balt=/i.test(m[0])) issues.push({ file, line: lineOf(html, m.index!), severity: "MEDIUM", rule: "img-alt", message: "Gambar tanpa atribut alt." });
  }
  // tombol tanpa label
  for (const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    stats.buttons++;
    const text = m[2].replace(/<[^>]+>/g, "").trim();
    if (!text && !/aria-label=/i.test(m[1])) issues.push({ file, line: lineOf(html, m.index!), severity: "MEDIUM", rule: "button-name", message: "Tombol tanpa teks atau aria-label." });
    if (!/onclick=|type=["']submit|@click|data-action|id=|class=/i.test(m[1]) && !/<form/i.test(html))
      issues.push({ file, line: lineOf(html, m.index!), severity: "LOW", rule: "button-handler", message: "Tombol tidak memiliki handler/identifier yang terlihat — periksa apakah tombol berfungsi." });
  }
  // link
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    stats.links++;
    const href = /href=["']([^"']*)["']/i.exec(m[1])?.[1];
    if (href === undefined) issues.push({ file, line: lineOf(html, m.index!), severity: "LOW", rule: "link-href", message: "<a> tanpa href." });
    else if (href === "#" || href === "") issues.push({ file, line: lineOf(html, m.index!), severity: "LOW", rule: "link-dead", message: `Link dengan href="${href}" (tidak mengarah ke mana pun).` });
    else if (href.startsWith("javascript:")) issues.push({ file, line: lineOf(html, m.index!), severity: "MEDIUM", rule: "link-js", message: "Link memakai javascript: URL." });
    else if (opts.existingPaths && !/^(https?:|mailto:|tel:|#|\/\/|data:)/i.test(href)) {
      const target = resolveRel(file, href.split(/[?#]/)[0]);
      if (target && !opts.existingPaths.has(target) && !opts.existingPaths.has(target + "/index.html") && !opts.existingPaths.has(target + ".html"))
        issues.push({ file, line: lineOf(html, m.index!), severity: "HIGH", rule: "link-broken", message: `Link ke "${href}" tidak ditemukan di proyek.` });
    }
  }
  // asset lokal hilang
  if (opts.existingPaths) {
    for (const m of html.matchAll(/<(?:script|img|link)\b[^>]*(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
      const ref = m[1];
      if (/^(https?:|\/\/|data:|#|mailto:)/i.test(ref)) continue;
      const target = resolveRel(file, ref.split(/[?#]/)[0]);
      if (target && /\.(js|css|png|jpe?g|svg|webp|gif|ico|mjs)$/i.test(target) && !opts.existingPaths.has(target))
        issues.push({ file, line: lineOf(html, m.index!), severity: "HIGH", rule: "asset-missing", message: `Asset "${ref}" tidak ditemukan di proyek.` });
    }
  }
  stats.scripts = (html.match(/<script\b/gi) ?? []).length;
  stats.stylesheets = (html.match(/<link[^>]+rel=["']stylesheet/gi) ?? []).length;
  // form
  for (const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    stats.forms++;
    if (!/action=|onsubmit=|id=/i.test(m[1])) issues.push({ file, line: lineOf(html, m.index!), severity: "MEDIUM", rule: "form-handler", message: "Form tanpa action/onsubmit/id — kemungkinan tidak memproses data." });
    if (!/type=["']submit|<button(?![^>]*type=["']button)/i.test(m[2])) issues.push({ file, line: lineOf(html, m.index!), severity: "LOW", rule: "form-submit", message: "Form tanpa tombol submit." });
  }
  // input tanpa label
  for (const m of html.matchAll(/<input\b([^>]*)>/gi)) {
    stats.inputs++;
    const a = m[1];
    if (/type=["'](hidden|submit|button)/i.test(a)) continue;
    const id = /\bid=["']([^"']+)/i.exec(a)?.[1];
    const labelled = /aria-label=|placeholder=|aria-labelledby=/i.test(a) || (id && new RegExp(`for=["']${id}["']`).test(html));
    if (!labelled) issues.push({ file, line: lineOf(html, m.index!), severity: "LOW", rule: "input-label", message: "Input tanpa label/aria-label." });
  }
  // id duplikat
  const ids = new Map<string, number>();
  for (const m of html.matchAll(/\sid=["']([^"']+)["']/gi)) ids.set(m[1], (ids.get(m[1]) ?? 0) + 1);
  for (const [id, n] of ids) if (n > 1) issues.push({ file, severity: "MEDIUM", rule: "duplicate-id", message: `id="${id}" dipakai ${n} kali.` });
  // keseimbangan tag sederhana
  const stack: { tag: string; idx: number }[] = [];
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, (s) => " ".repeat(s.length)).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, (s) => " ".repeat(s.length));
  for (const m of cleaned.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g)) {
    const tag = m[1].toLowerCase();
    if (VOID.has(tag) || m[2] === "/") continue;
    if (m[0].startsWith("</")) {
      const pos = stack.map((s) => s.tag).lastIndexOf(tag);
      if (pos === -1) issues.push({ file, line: lineOf(html, m.index!), severity: "MEDIUM", rule: "tag-unopened", message: `Tag penutup </${tag}> tanpa pembuka.` });
      else stack.length = pos;
    } else if (!["p", "li", "option", "td", "tr", "th", "dt", "dd"].includes(tag)) stack.push({ tag, idx: m.index! });
  }
  for (const s of stack.slice(0, 5))
    issues.push({ file, line: lineOf(html, s.idx), severity: "MEDIUM", rule: "tag-unclosed", message: `Tag <${s.tag}> tidak ditutup.` });
  return { issues, stats };
}

function resolveRel(from: string, ref: string) {
  if (!ref) return null;
  const base = ref.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const seg of ref.replace(/^\//, "").split("/")) {
    if (seg === "..") base.pop();
    else if (seg && seg !== ".") base.push(seg);
  }
  return base.join("/");
}
