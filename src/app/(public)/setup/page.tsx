import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { CheckCircle2, CircleDashed, XCircle, Database, KeyRound, Rocket } from "lucide-react";
import { envChecks, isSetupComplete } from "@/lib/setup";
import { PROVIDERS } from "@/config/agents";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Setup" };

async function dbStatus(): Promise<{ state: "not_configured" | "unreachable" | "not_migrated" | "ready"; detail?: string }> {
  if (!process.env.DATABASE_URL) return { state: "not_configured" };
  try {
    const { db } = await import("@/lib/db");
    const r = await db.execute<{ t: string | null }>(sql`select to_regclass('public.agents')::text as t`);
    if (!r.rows[0]?.t) return { state: "not_migrated" };
    return { state: "ready" };
  } catch (e) {
    return { state: "unreachable", detail: (e as Error).message.slice(0, 160) };
  }
}

const Row = ({ ok, required, name, hint }: { ok: boolean; required: boolean; name: string; hint: string }) => (
  <li className="flex items-start gap-3 px-5 py-3">
    {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-200" /> : required ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" /> : <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-faint" />}
    <div className="min-w-0 flex-1">
      <p className="font-mono text-sm">{name} {required && <span className="ml-1 text-[10px] text-faint">WAJIB</span>}</p>
      <p className="text-xs text-muted">{hint}</p>
    </div>
    <span className={`font-mono text-[11px] ${ok ? "text-lime-200" : required ? "text-red-300" : "text-faint"}`}>{ok ? "TERISI" : "BELUM"}</span>
  </li>
);

export default async function SetupPage() {
  const checks = envChecks();
  const done = isSetupComplete();
  const db = await dbStatus();
  const providers = Object.values(PROVIDERS).map((p) => ({ name: p.env, ok: !!process.env[p.env], label: p.label }));
  const ready = done && db.state === "ready";
  const dbText = {
    not_configured: "DATABASE_URL belum diisi.",
    unreachable: `Tidak dapat terhubung ke database. ${db.detail ?? ""}`,
    not_migrated: "Terhubung, tetapi tabel belum dibuat. Deploy ulang (build menjalankan migrasi) atau jalankan npm run db:setup.",
    ready: "Terhubung dan tabel sudah siap.",
  }[db.state];

  return (
    <div className="mx-auto max-w-3xl px-5 pb-24 pt-32">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted">SETUP</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{ready ? "Aplikasi siap digunakan." : "Selesaikan konfigurasi."}</h1>
      <p className="mt-3 text-muted">
        {ready
          ? "Database dan secret sudah terpasang. Silakan login sebagai admin untuk mengatur API key agent."
          : "Aplikasi sudah ter-deploy, tetapi fitur login, dashboard, dan agent membutuhkan database serta secret. Isi environment variable di Vercel → Settings → Environment Variables, lalu Redeploy."}
      </p>

      <section className="mt-8 overflow-hidden rounded-2xl border border-line bg-card">
        <h2 className="flex items-center gap-2 border-b border-line px-5 py-4 text-sm font-semibold"><KeyRound className="h-4 w-4" /> Environment variable</h2>
        <ul className="divide-y divide-line/70">{checks.map((c) => <Row key={c.name} {...c} />)}</ul>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-card">
        <h2 className="flex items-center gap-2 border-b border-line px-5 py-4 text-sm font-semibold"><Database className="h-4 w-4" /> Database</h2>
        <p className={`px-5 py-4 text-sm ${db.state === "ready" ? "text-lime-200" : db.state === "not_configured" ? "text-muted" : "text-amber-200"}`}>{dbText}</p>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-card">
        <h2 className="border-b border-line px-5 py-4 text-sm font-semibold">API key AI (opsional, bisa diisi nanti)</h2>
        <ul className="divide-y divide-line/70">
          {providers.map((p) => <Row key={p.name} ok={p.ok} required={false} name={p.name} hint={p.label} />)}
        </ul>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">Tanpa API key, agent berstatus NOT CONFIGURED dan tidak akan memberikan jawaban palsu. Key juga bisa diatur dari Admin → Manage Agents.</p>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        {ready ? (
          <Link href="/admin/login" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-black hover:bg-neutral-200"><Rocket className="h-4 w-4" /> Login admin</Link>
        ) : (
          <Link href="/setup" className="inline-flex h-11 items-center rounded-xl bg-white px-5 text-sm font-medium text-black hover:bg-neutral-200">Periksa ulang</Link>
        )}
        <Link href="/" className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm hover:bg-white/5">Kembali ke beranda</Link>
      </div>
      <p className="mt-6 text-xs text-faint">Halaman ini hanya menampilkan apakah variabel sudah diisi — nilainya tidak pernah ditampilkan.</p>
    </div>
  );
}
