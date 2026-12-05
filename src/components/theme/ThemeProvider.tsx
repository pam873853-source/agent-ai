"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { THEME_STORAGE_KEY } from "./theme-script";

export type ThemePref = "system" | "dark" | "light";
type Ctx = { pref: ThemePref; resolved: "dark" | "light"; setPref: (p: ThemePref) => void };
const ThemeCtx = createContext<Ctx>({ pref: "system", resolved: "dark", setPref: () => {} });

const mql = () => window.matchMedia("(prefers-color-scheme: light)");
function apply(pref: ThemePref) {
  const resolved = pref === "system" ? (mql().matches ? "light" : "dark") : pref;
  const d = document.documentElement;
  d.dataset.theme = resolved;
  d.dataset.themePref = pref;
  d.style.colorScheme = resolved;
  return resolved;
}

/** Tiga mode tampilan: Sistem (ikuti perangkat), Gelap, Terang. Preferensi tampilan disimpan di perangkat. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>("system");
  const [resolved, setResolved] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = (localStorage.getItem(THEME_STORAGE_KEY) as ThemePref | null) ?? "system";
    const p: ThemePref = saved === "light" || saved === "dark" ? saved : "system";
    setPrefState(p);
    setResolved(apply(p));
  }, []);

  useEffect(() => {
    if (pref !== "system") return;
    const m = mql();
    const on = () => setResolved(apply("system"));
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [pref]);

  useEffect(() => {
    // Sinkron antar-tab
    const on = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const p = (e.newValue as ThemePref) || "system";
      setPrefState(p);
      setResolved(apply(p));
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);

  const setPref = useCallback((p: ThemePref) => {
    try { localStorage.setItem(THEME_STORAGE_KEY, p); } catch {}
    setPrefState(p);
    setResolved(apply(p));
  }, []);

  return <ThemeCtx.Provider value={{ pref, resolved, setPref }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
