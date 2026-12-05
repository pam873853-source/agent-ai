import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "AGENT AI — 6 Pekerja", template: "%s · AGENT AI" },
  description: "Platform multi-agent AI dengan enam pekerja AI spesialis yang membangun, memperbaiki, mendesain, dan menguji proyek digital Anda.",
  applicationName: "AGENT AI",
};

export const viewport: Viewport = { themeColor: "#080808", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh bg-bg text-fg antialiased">
        {children}
        <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "#151515", border: "1px solid #292929", color: "#fff" } }} />
      </body>
    </html>
  );
}
