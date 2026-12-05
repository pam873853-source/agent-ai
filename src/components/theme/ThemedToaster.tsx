"use client";

import { Toaster } from "sonner";
import { useTheme } from "./ThemeProvider";

export function ThemedToaster() {
  const { resolved } = useTheme();
  return <Toaster theme={resolved} position="bottom-right" toastOptions={{ style: { background: "var(--color-card)", border: "1px solid var(--color-line)", color: "var(--color-fg)" } }} />;
}
