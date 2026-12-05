import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function isPrivateIp(ip: string) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
    return false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

/** Validasi URL publik untuk mencegah SSRF (dipakai Dimas saat menguji website). */
export async function assertPublicUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL tidak valid");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Hanya http/https yang diizinkan");
  if (url.username || url.password) throw new Error("URL dengan kredensial tidak diizinkan");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new Error("Host internal tidak diizinkan");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  for (const a of addrs) if (isPrivateIp(a.address)) throw new Error("Alamat IP privat tidak diizinkan");
  return url;
}

/** fetch dengan validasi SSRF di setiap redirect, timeout, dan batas ukuran. */
export async function safeFetch(raw: string, opts: { timeoutMs?: number; maxBytes?: number } = {}) {
  const { timeoutMs = 15000, maxBytes = 3_000_000 } = opts;
  let current = raw;
  for (let i = 0; i < 5; i++) {
    await assertPublicUrl(current);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const started = Date.now();
    const res = await fetch(current, {
      redirect: "manual",
      signal: ctrl.signal,
      headers: { "user-agent": "AgentAI-Dimas-QA/1.0 (+website tester)" },
    }).finally(() => clearTimeout(timer));
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      current = new URL(res.headers.get("location")!, current).toString();
      continue;
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    return {
      finalUrl: current,
      status: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      body: Buffer.concat(chunks).toString("utf8"),
      bytes: total,
      ttfbMs: Date.now() - started,
    };
  }
  throw new Error("Terlalu banyak redirect");
}
