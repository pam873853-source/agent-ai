"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

const LINKS = [
  { href: "/#home", label: "Home" },
  { href: "/#agents", label: "Our Agents" },
  { href: "/#cara-kerja", label: "Cara Kerja" },
  { href: "/#features", label: "Features" },
  { href: "/#how", label: "How It Works" },
];

export function Navbar({ loggedIn }: { loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${scrolled ? "glass border-b border-line" : "border-b border-transparent"}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8" aria-label="Navigasi utama">
        <Logo />
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="focus-ring rounded-md px-3 py-2 text-sm text-muted transition-colors hover:text-white">{l.label}</a>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle className="mr-1" />
          {loggedIn ? (
            <Link href="/dashboard" className="focus-ring inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-black hover:bg-neutral-200">Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="focus-ring inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-white">Login</Link>
              <Link href="/register" className="focus-ring inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-black transition hover:bg-neutral-200">Get Started</Link>
            </>
          )}
        </div>
        <button className="focus-ring grid h-10 w-10 place-items-center rounded-lg border border-line md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>
      {open && (
        <div className="glass border-t border-line px-5 pb-5 pt-2 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-md py-3 text-sm text-neutral-300">{l.label}</a>
          ))}
          <div className="mt-2 flex items-center justify-between border-t border-line py-3"><span className="text-sm text-muted">Tampilan</span><ThemeToggle withLabels /></div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {loggedIn ? (
              <Link href="/dashboard" className="col-span-2 flex h-11 items-center justify-center rounded-lg bg-white text-sm font-medium text-black">Dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="flex h-11 items-center justify-center rounded-lg border border-line text-sm">Login</Link>
                <Link href="/register" className="flex h-11 items-center justify-center rounded-lg bg-white text-sm font-medium text-black">Get Started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
