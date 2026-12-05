import ts from "typescript";
import { analyzeHtml, type Issue } from "./html";

export type StaticReport = {
  checkedFiles: number;
  totalFiles: number;
  errors: number;
  warnings: number;
  issues: Issue[];
  notes: string[];
};

function tsSyntax(file: string, src: string): Issue[] {
  const out = ts.transpileModule(src, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, allowJs: true },
  });
  return (out.diagnostics ?? []).slice(0, 10).map((d) => ({
    file,
    line: d.start !== undefined ? src.slice(0, d.start).split("\n").length : undefined,
    severity: "CRITICAL" as const,
    rule: "syntax",
    message: ts.flattenDiagnosticMessageText(d.messageText, " "),
  }));
}

function cssCheck(file: string, src: string): Issue[] {
  const issues: Issue[] = [];
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(["'])(?:\\.|(?!\1).)*\1/g, "''");
  let depth = 0;
  let line = 1;
  for (const ch of clean) {
    if (ch === "\n") line++;
    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth < 0) {
        issues.push({ file, line, severity: "CRITICAL", rule: "css-brace", message: "Kurung kurawal penutup berlebih." });
        depth = 0;
      }
    }
  }
  if (depth > 0) issues.push({ file, severity: "CRITICAL", rule: "css-brace", message: `${depth} kurung kurawal tidak ditutup.` });
  const empty = (clean.match(/\{\s*\}/g) ?? []).length;
  if (empty) issues.push({ file, severity: "LOW", rule: "css-empty", message: `${empty} rule CSS kosong.` });
  return issues;
}

function phpCheck(file: string, src: string): Issue[] {
  const issues: Issue[] = [];
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(["'])(?:\\.|(?!\1).)*\1/g, "''").replace(/(\/\/|#).*$/gm, "");
  const pairs: [string, string][] = [["{", "}"], ["(", ")"], ["[", "]"]];
  for (const [o, c] of pairs) {
    const diff = code.split(o).length - code.split(c).length;
    if (diff !== 0) issues.push({ file, severity: "HIGH", rule: "php-balance", message: `Jumlah '${o}' dan '${c}' tidak seimbang (selisih ${diff}).` });
  }
  if (/\$[a-zA-Z_]\w*\s*=\s*\$_(GET|POST|REQUEST)\[[^\]]+\]\s*;[\s\S]*?(mysql_query|mysqli_query)\s*\([^)]*\$/.test(src))
    issues.push({ file, severity: "HIGH", rule: "php-sqli", message: "Kemungkinan SQL injection: input request langsung dipakai di query." });
  if (/\bmysql_\w+\(/.test(src)) issues.push({ file, severity: "HIGH", rule: "php-deprecated", message: "Fungsi mysql_* sudah dihapus di PHP 7+; gunakan PDO/mysqli." });
  return issues;
}

function pyCheck(file: string, src: string): Issue[] {
  const issues: Issue[] = [];
  const lines = src.split("\n");
  let tabs = false;
  let spaces = false;
  lines.forEach((l, i) => {
    const ind = /^[ \t]*/.exec(l)![0];
    if (ind.includes("\t")) tabs = true;
    if (ind.includes(" ")) spaces = true;
    if (/^\s*(def|class|if|elif|else|for|while|try|except|finally|with)\b[^#]*[^:\s#]\s*$/.test(l) && !/\\$/.test(l) && !/[(\[{,]\s*$/.test(l))
      issues.push({ file, line: i + 1, severity: "HIGH", rule: "py-colon", message: "Kemungkinan tanda ':' hilang di akhir statement blok." });
    if (/^\s*print\s+["']/.test(l)) issues.push({ file, line: i + 1, severity: "HIGH", rule: "py2-print", message: "Sintaks print Python 2 — gunakan print()." });
  });
  if (tabs && spaces) issues.push({ file, severity: "HIGH", rule: "py-indent", message: "Campuran tab dan spasi untuk indentasi." });
  return issues.slice(0, 15);
}

/** Pemeriksaan statis nyata untuk seluruh file proyek. Tidak mengeksekusi kode pengguna. */
export function runStaticChecks(files: { path: string; content: string }[]): StaticReport {
  const issues: Issue[] = [];
  const notes: string[] = [];
  const paths = new Set(files.map((f) => f.path));
  let checked = 0;
  for (const f of files) {
    const ext = f.path.split(".").pop()?.toLowerCase() ?? "";
    if (["js", "jsx", "ts", "tsx", "mjs", "cjs"].includes(ext)) {
      checked++;
      issues.push(...tsSyntax(f.path, f.content));
      if (/\beval\s*\(/.test(f.content)) issues.push({ file: f.path, severity: "HIGH", rule: "eval", message: "Penggunaan eval() berisiko keamanan." });
      if (/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(f.content))
        issues.push({ file: f.path, severity: "MEDIUM", rule: "xss", message: "innerHTML/dangerouslySetInnerHTML — pastikan input disanitasi (XSS)." });
      if (/(sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|sk-ant-[A-Za-z0-9_-]{20,})/.test(f.content))
        issues.push({ file: f.path, severity: "CRITICAL", rule: "secret-leak", message: "Terdeteksi API key hardcoded di source code." });
      const cl = (f.content.match(/console\.log\(/g) ?? []).length;
      if (cl > 5) issues.push({ file: f.path, severity: "LOW", rule: "console-log", message: `${cl} console.log tersisa.` });
    } else if (ext === "json") {
      checked++;
      try {
        const j = JSON.parse(f.content);
        if (f.path.endsWith("package.json")) {
          if (!j.name) issues.push({ file: f.path, severity: "LOW", rule: "pkg-name", message: "package.json tanpa field name." });
          if (!j.scripts?.build && !j.scripts?.start && !j.scripts?.dev) issues.push({ file: f.path, severity: "MEDIUM", rule: "pkg-scripts", message: "package.json tidak memiliki script dev/build/start." });
        }
      } catch (e) {
        issues.push({ file: f.path, severity: "CRITICAL", rule: "json-parse", message: `JSON tidak valid: ${(e as Error).message}` });
      }
    } else if (["html", "htm"].includes(ext)) {
      checked++;
      issues.push(...analyzeHtml(f.path, f.content, { existingPaths: paths }).issues);
    } else if (["css", "scss", "less"].includes(ext)) {
      checked++;
      issues.push(...cssCheck(f.path, f.content));
    } else if (ext === "php") {
      checked++;
      issues.push(...phpCheck(f.path, f.content));
    } else if (ext === "py") {
      checked++;
      issues.push(...pyCheck(f.path, f.content));
    }
  }
  if (files.some((f) => f.path.endsWith(".py"))) notes.push("Python diperiksa dengan heuristik statis (indentasi, ':' blok, print Py2) — bukan interpreter.");
  if (files.some((f) => f.path.endsWith(".php"))) notes.push("PHP diperiksa dengan heuristik statis (keseimbangan kurung, API usang, pola SQLi) — bukan interpreter.");
  notes.push("JS/TS/JSX/TSX diperiksa dengan parser TypeScript (syntax diagnostics). Kode pengguna tidak dieksekusi.");
  const errors = issues.filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH").length;
  return { checkedFiles: checked, totalFiles: files.length, errors, warnings: issues.length - errors, issues: issues.slice(0, 200), notes };
}

export function formatReport(r: StaticReport) {
  const lines = [
    `Pemeriksaan otomatis: ${r.checkedFiles}/${r.totalFiles} file diperiksa, ${r.errors} error (CRITICAL/HIGH), ${r.warnings} peringatan.`,
    ...r.notes.map((n) => `Catatan: ${n}`),
    ...r.issues.map((i) => `- [${i.severity}] ${i.file}${i.line ? `:${i.line}` : ""} (${i.rule}) ${i.message}`),
  ];
  return lines.join("\n");
}
