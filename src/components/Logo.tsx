import Link from "next/link";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="8" stroke="currentColor" strokeOpacity="0.9" strokeWidth="1.5" />
      <rect x="8" y="8" width="4" height="4" fill="currentColor" />
      <rect x="14" y="8" width="4" height="4" fill="currentColor" fillOpacity="0.55" />
      <rect x="20" y="8" width="4" height="4" fill="currentColor" />
      <rect x="8" y="14" width="4" height="4" fill="currentColor" fillOpacity="0.55" />
      <rect x="14" y="14" width="4" height="4" fill="currentColor" />
      <rect x="20" y="14" width="4" height="4" fill="currentColor" fillOpacity="0.55" />
      <rect x="8" y="20" width="16" height="4" fill="currentColor" fillOpacity="0.85" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="focus-ring flex items-center gap-2.5 rounded-md" aria-label="AGENT AI beranda">
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[0.08em]">AGENT AI</span>
    </Link>
  );
}
