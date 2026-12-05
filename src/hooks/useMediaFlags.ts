"use client";

import { useEffect, useState } from "react";

/** Deteksi perangkat mobile & preferensi prefers-reduced-motion. */
export function useMediaFlags() {
  const [flags, setFlags] = useState({ mobile: false, reduced: false });
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px), (pointer: coarse)");
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setFlags({ mobile: mq.matches, reduced: rm.matches });
    update();
    mq.addEventListener("change", update);
    rm.addEventListener("change", update);
    return () => {
      mq.removeEventListener("change", update);
      rm.removeEventListener("change", update);
    };
  }, []);
  return flags;
}

/** True saat elemen terlihat di viewport (untuk lazy-load & pause rendering 3D). */
export function useInView<T extends Element>(ref: React.RefObject<T | null>, rootMargin = "200px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}
