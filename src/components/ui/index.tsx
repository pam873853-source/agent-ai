"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg"; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = "secondary", size = "md", loading, className = "", children, disabled, ...rest }, ref) {
  const v = {
    primary: "bg-white text-black hover:bg-neutral-200 border border-white",
    secondary: "bg-card text-white border border-line hover:border-line-strong hover:bg-elevated",
    ghost: "text-muted hover:text-white hover:bg-white/5 border border-transparent",
    danger: "bg-transparent text-red-300 border border-red-400/30 hover:bg-red-500/10",
  }[variant];
  const s = { sm: "h-8 px-3 text-xs gap-1.5", md: "h-10 px-4 text-sm gap-2", lg: "h-12 px-6 text-[15px] gap-2" }[size];
  return (
    <button ref={ref} disabled={disabled || loading} className={`focus-ring inline-flex shrink-0 items-center justify-center rounded-lg font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${v} ${s} ${className}`} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...rest }, ref) {
  return <input ref={ref} className={`h-10 w-full rounded-lg border border-line bg-[#0e0e0e] px-3 text-sm text-white placeholder:text-faint outline-none transition-colors focus:border-neutral-500 ${className}`} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = "", ...rest }, ref) {
  return <textarea ref={ref} className={`w-full rounded-lg border border-line bg-[#0e0e0e] px-3 py-2 text-sm text-white placeholder:text-faint outline-none transition-colors focus:border-neutral-500 ${className}`} {...rest} />;
});

export function Select({ className = "", ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`h-10 w-full rounded-lg border border-line bg-[#0e0e0e] px-3 text-sm text-white outline-none focus:border-neutral-500 ${className}`} {...rest} />;
}

export function Label({ children, htmlFor, hint }: { children: React.ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted">
      <span>{children}</span>
      {hint && <span className="font-normal text-faint">{hint}</span>}
    </label>
  );
}

export function Card({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-[14px] border border-line bg-card shadow-[0_1px_0_rgba(255,255,255,0.03)_inset,0_8px_24px_-12px_rgba(0,0,0,0.6)] ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, action, desc }: { title: React.ReactNode; action?: React.ReactNode; desc?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {desc && <p className="mt-0.5 text-xs text-muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className = "" }: { children: React.ReactNode; tone?: "neutral" | "ok" | "warn" | "err" | "solid"; className?: string }) {
  const t = {
    neutral: "border-line text-muted",
    ok: "border-lime-200/25 text-lime-200 bg-lime-200/5",
    warn: "border-amber-300/25 text-amber-200 bg-amber-300/5",
    err: "border-red-300/25 text-red-300 bg-red-400/5",
    solid: "border-white bg-white text-black",
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${t} ${className}`}>{children}</span>;
}

export function StatusDot({ status, className = "" }: { status: string; className?: string }) {
  const c = status === "WORKING" || status === "ONLINE" || status === "CONNECTED" || status === "COMPLETED" ? "bg-lime-200" : status === "THINKING" || status === "RUNNING" || status === "QUEUED" || status === "MAINTENANCE" ? "bg-amber-200" : status === "ERROR" || status === "FAILED" || status === "OFFLINE" ? "bg-red-300" : "bg-neutral-500";
  const pulse = ["WORKING", "THINKING", "RUNNING", "ONLINE"].includes(status);
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c} ${pulse ? "pulse-dot" : ""} ${className}`} />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function Empty({ icon, title, desc, action }: { icon?: React.ReactNode; title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-line bg-elevated text-muted">{icon}</div>}
      <p className="text-sm font-medium text-white">{title}</p>
      {desc && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/5 ${className}`}>
      <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-card sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button onClick={onClose} className="focus-ring rounded-md px-2 py-1 text-muted hover:text-white" aria-label="Tutup">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
