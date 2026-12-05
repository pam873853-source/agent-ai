"use client";

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** Fetch JSON ke API internal (cookie sesi HttpOnly otomatis terkirim). */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 503 && typeof window !== "undefined" && (data.code === "MAINTENANCE" || data.code === "OFFLINE")) window.dispatchEvent(new CustomEvent("agentai:maintenance"));
    if (res.status === 403 && data.code === "PASSWORD_CHANGE_REQUIRED" && typeof window !== "undefined") window.location.href = "/change-password";
    throw new ApiError(data.error || `HTTP ${res.status}`, res.status, data.code);
  }
  return data as T;
}

export function timeAgo(d: string | Date | null | undefined) {
  if (!d) return "-";
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return `${Math.max(s, 0)} dtk lalu`;
  if (s < 3600) return `${Math.floor(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
