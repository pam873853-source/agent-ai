import Link from "next/link";
import { Logo } from "@/components/Logo";

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between md:px-8">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-relaxed text-muted">Platform multi-agent AI dengan enam pekerja spesialis yang bekerja bersama dalam kantor virtual 3D.</p>
        </div>
        <nav className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm sm:grid-cols-4" aria-label="Footer">
          <Link href="/about" className="text-muted hover:text-white">About</Link>
          <Link href="/docs" className="text-muted hover:text-white">Documentation</Link>
          <Link href="/privacy" className="text-muted hover:text-white">Privacy Policy</Link>
          <Link href="/terms" className="text-muted hover:text-white">Terms</Link>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-faint md:px-8">© {new Date().getFullYear()} AGENT AI. All rights reserved.</p>
      </div>
    </footer>
  );
}
