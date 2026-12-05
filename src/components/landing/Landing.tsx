"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef } from "react";
import { MotionConfig, motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight, Users, Radio, Code2, Wrench, Box as BoxIcon, ShieldCheck, FolderGit2, History, UserPlus, MessageSquareText, Split, Hammer, TestTube2, Download,
} from "lucide-react";
import { AGENTS_PUBLIC } from "@/config/agent-public";
import { useLiveAgents } from "@/hooks/useLiveAgents";
import { useInView, useMediaFlags } from "@/hooks/useMediaFlags";
import { OfficeExperience } from "@/components/office3d/OfficeExperience";
import { StatusDot } from "@/components/ui";
import { Reveal, item, stagger } from "./Reveal";
import { AgentWorkflows } from "./AgentWorkflows";

const HeroLineup = dynamic(() => import("@/components/office3d/HeroLineup"), { ssr: false });

const FEATURES = [
  { icon: Users, title: "6 Specialized AI Workers", desc: "Enam agent dengan peran, prompt, provider, dan model berbeda — dikonfigurasi dari Admin Panel." },
  { icon: Radio, title: "Real-Time AI Collaboration", desc: "Kelly membagi tugas, agent saling serah terima, dan setiap langkah di-stream langsung via SSE." },
  { icon: Code2, title: "AI Coding Assistant", desc: "Raka dan Bima menulis kode lengkap yang tersimpan sebagai file proyek, bukan sekadar teks chat." },
  { icon: Wrench, title: "Automatic Bug Fixing", desc: "Upload ZIP, kode, log, atau screenshot. Liana menganalisis, memperbaiki, lalu menyiapkan ZIP hasil." },
  { icon: BoxIcon, title: "3D Virtual Office", desc: "Kantor voxel interaktif yang menampilkan status asli setiap agent dari database." },
  { icon: ShieldCheck, title: "Website Testing", desc: "Dimas menjalankan pemeriksaan statis nyata dan tes URL publik, lalu melapor ke Liana bila ada bug." },
  { icon: FolderGit2, title: "Project Generation", desc: "Setiap hasil kerja menjadi proyek dengan file tree, editor, preview kode, dan unduhan ZIP." },
  { icon: History, title: "Chat History", desc: "Percakapan, task, dan log tersimpan di PostgreSQL — bisa dicari, dilanjutkan, dan diulang." },
];

const STEPS = [
  { icon: UserPlus, title: "Buat akun", desc: "Daftar dan masuk dengan sesi aman berbasis cookie HttpOnly." },
  { icon: MessageSquareText, title: "Ceritakan kebutuhan", desc: "Tulis perintah atau upload file di Chat Workspace. Pilih agent atau gunakan Auto Agent Mode." },
  { icon: Split, title: "Kelly membagi tugas", desc: "Router dan Kelly menentukan agent yang tepat dan menyusun rencana kerja." },
  { icon: Hammer, title: "Tim mulai bekerja", desc: "Misel merancang, Raka dan Bima menulis kode — semuanya di-stream secara langsung." },
  { icon: TestTube2, title: "Uji & perbaiki", desc: "Dimas menguji hasilnya. Jika ada bug, Liana memperbaiki lalu Dimas menguji ulang." },
  { icon: Download, title: "Unduh hasil", desc: "Lihat file di File Manager, edit bila perlu, dan unduh seluruh proyek sebagai ZIP." },
];

export function Landing({ heroTitle, heroSubtitle }: { heroTitle: string; heroSubtitle: string }) {
  const { agents, system, connected } = useLiveAgents();
  const { mobile, reduced } = useMediaFlags();
  const heroRef = useRef<HTMLDivElement>(null);
  const heroVisible = useInView(heroRef, "0px");
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const lightY = useTransform(scrollYProgress, [0, 1], [0, 220]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const statuses = Object.fromEntries(agents.map((a) => [a.id, a.status]));
  const sys = system?.status ?? (connected ? "ONLINE" : "…");
  const working = agents.filter((a) => a.status !== "IDLE").length;

  return (
    <MotionConfig reducedMotion="user">
      {/* HERO */}
      <section id="home" ref={heroRef} className="relative overflow-hidden pt-28 md:pt-32">
        <motion.div aria-hidden style={{ y: lightY }} className="pointer-events-none absolute left-1/2 top-[-10%] h-[620px] w-[900px] -translate-x-1/2 rounded-full glow-radial" />
        <div aria-hidden className="grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <motion.div style={{ y: textY, opacity: fade }} className="relative mx-auto max-w-4xl px-5 text-center">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-card/70 px-3 py-1.5 font-mono text-[11px] tracking-[0.14em] text-muted">
            <StatusDot status={sys} /> {sys === "SETUP" ? "SETUP DIPERLUKAN · 6 AGENT" : <>SYSTEM {sys} · {working > 0 ? `${working} AGENT AKTIF` : "6 AGENT SIAP"}</>}
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }} className="mt-6 text-balance text-[clamp(2.6rem,7vw,5.4rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
            {heroTitle}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.18, ease: [0.22, 1, 0.36, 1] }} className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted md:text-lg">
            {heroSubtitle}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.28 }} className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="focus-ring group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 text-[15px] font-medium text-black transition hover:bg-neutral-200 sm:w-auto">
              Mulai Sekarang <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#office" className="focus-ring inline-flex h-12 w-full items-center justify-center rounded-xl border border-line bg-card/60 px-6 text-[15px] text-white transition hover:border-line-strong sm:w-auto">
              Kenali Para Agent
            </a>
          </motion.div>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, delay: 0.3 }} className="relative mx-auto mt-6 h-[340px] max-w-6xl sm:h-[420px] md:h-[480px]">
          <HeroLineup reduced={reduced} mobile={mobile} paused={!heroVisible} statuses={statuses} />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-bg to-transparent" />
        </motion.div>
      </section>

      {/* KANTOR 3D */}
      <section id="office" className="relative mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8 md:py-28">
        <Reveal className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-xs tracking-[0.2em] text-muted">INTERACTIVE 3D OFFICE</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">Kantor tempat tim Anda bekerja.</h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">Label di atas setiap karakter menampilkan status asli dari backend. Saat agent menerima tugas, karakternya mulai mengetik — bukan animasi palsu.</p>
        </Reveal>
        <Reveal y={50}>
          <OfficeExperience agents={agents} />
        </Reveal>
      </section>

      {/* CARA KERJA SETIAP AGENT */}
      <AgentWorkflows statuses={statuses} />

      {/* AGENTS */}
      <section id="agents" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8">
        <Reveal>
          <p className="font-mono text-xs tracking-[0.2em] text-muted">OUR AGENTS</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">Enam spesialis. Satu tim.</h2>
        </Reveal>
        <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: false, amount: 0.15 }} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AGENTS_PUBLIC.map((a) => {
            const live = agents.find((x) => x.id === a.id);
            return (
              <motion.li key={a.id} variants={item} className="group relative overflow-hidden rounded-2xl border border-line bg-card p-6 transition-colors hover:border-line-strong">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-xl border border-line font-mono text-sm font-semibold" style={{ background: `linear-gradient(135deg, ${a.look.shirt}22, transparent)` }}>{a.name[0]}</div>
                    <div>
                      <h3 className="font-semibold tracking-wide">{live?.name ?? a.name}</h3>
                      <p className="text-xs text-muted">{a.role}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-muted">
                    <StatusDot status={live?.status ?? "IDLE"} /> {live?.status ?? "—"}
                  </span>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-neutral-300">{a.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {a.skills.slice(0, 4).map((s) => (
                    <span key={s} className="rounded-md border border-line px-2 py-0.5 text-[11px] text-muted">{s}</span>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
                  <span className="font-mono">{live ? (live.configured ? `${live.provider} · ${live.model}` : "NOT CONFIGURED") : "…"}</span>
                  <Link href={`/workspace?agent=${a.id}`} className="inline-flex items-center gap-1 text-white opacity-70 transition group-hover:opacity-100">Chat <ArrowRight className="h-3 w-3" /></Link>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8">
        <Reveal>
          <p className="font-mono text-xs tracking-[0.2em] text-muted">FEATURES</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">Semua yang dibutuhkan tim AI sungguhan.</h2>
        </Reveal>
        <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={{ once: false, amount: 0.12 }} className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <motion.div key={f.title} variants={item} className="group bg-card p-6 transition-colors hover:bg-elevated">
              <f.icon className="h-5 w-5 text-white transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={1.6} />
              <h3 className="mt-5 text-[15px] font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8">
        <Reveal>
          <p className="font-mono text-xs tracking-[0.2em] text-muted">HOW IT WORKS</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">Dari ide ke proyek dalam enam langkah.</h2>
        </Reveal>
        <ol className="relative mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={(i % 3) * 0.08} className="relative rounded-2xl border border-line bg-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-faint">0{i + 1}</span>
                <s.icon className="h-5 w-5 text-muted" strokeWidth={1.6} />
              </div>
              <h3 className="mt-6 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.desc}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
        <Reveal className="relative overflow-hidden rounded-3xl border border-line bg-card px-6 py-16 text-center md:py-24">
          <div aria-hidden className="grid-bg absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="relative">
            <h2 className="text-balance text-3xl font-semibold tracking-tight md:text-6xl">Your AI Team Is Ready To Work.</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted">Enam pekerja AI menunggu instruksi pertama Anda.</p>
            <Link href="/register" className="focus-ring group mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-7 text-[15px] font-medium text-black transition hover:bg-neutral-200">
              Start Working Now <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </section>
    </MotionConfig>
  );
}
