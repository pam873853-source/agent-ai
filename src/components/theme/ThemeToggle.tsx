"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePref } from "./ThemeProvider";

const OPTIONS: { id: ThemePref; label: string; icon: typeof Sun }[] = [
  { id: "system", label: "Sistem", icon: Monitor },
  { id: "dark", label: "Gelap", icon: Moon },
  { id: "light", label: "Terang", icon: Sun },
];

/** Segmented control 3 mode. `withLabels` menampilkan teks (dipakai di halaman Settings). */
export function ThemeToggle({ withLabels = false, className = "" }: { withLabels?: boolean; className?: string }) {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Mode tampilan" className={`inline-flex items-center gap-0.5 rounded-lg border border-line bg-sunken p-0.5 ${className}`}>
      {OPTIONS.map((o) => {
        const active = pref === o.id;
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={active}
            aria-label={`Mode ${o.label}`}
            title={`Mode ${o.label}`}
            onClick={() => setPref(o.id)}
            className={`focus-ring inline-flex items-center justify-center gap-1.5 rounded-md text-xs transition-colors ${withLabels ? "h-9 px-3" : "h-7 w-7"} ${active ? "bg-elevated text-fg shadow-sm ring-1 ring-line-strong" : "text-muted hover:text-fg"}`}
          >
            <o.icon className="h-3.5 w-3.5" strokeWidth={1.8} />
            {withLabels && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
