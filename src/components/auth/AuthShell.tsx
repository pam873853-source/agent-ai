import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export function AuthShell({ title, subtitle, children, footer, badge }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; badge?: string }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-16">
      <div aria-hidden className="grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full glow-radial opacity-80" />
      <ThemeToggle className="absolute right-4 top-4 z-10" />
      <div className="relative w-full max-w-[400px]">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center gap-2.5" aria-label="Kembali ke beranda">
          <LogoMark size={32} />
          <span className="font-semibold tracking-[0.08em]">AGENT AI</span>
        </Link>
        <div className="rounded-2xl border border-line bg-card/90 p-6 shadow-2xl backdrop-blur sm:p-8">
          {badge && <p className="mb-3 inline-flex rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] tracking-[0.16em] text-muted">{badge}</p>}
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}

export function FieldError({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <p className="mt-1.5 text-xs text-red-300" role="alert">{msg}</p>;
}
