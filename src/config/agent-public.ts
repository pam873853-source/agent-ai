/** Data publik agent untuk UI (tanpa system prompt). Dihasilkan dari src/config/agents.ts. */
import type { AgentId } from "./agents";

export type AgentPublic = {
  id: AgentId; name: string; role: string; description: string; skills: string[];
  workingLabel: string; activity: string; provider: string; fallbackProvider: string | null;
  look: { shirt: string; pants: string; hair: string; skin: string; accessory: "glasses" | "headset" | "tie" | "badge" | "cap" | "none"; desk: "laptop" | "dual" | "tablet" | "servers" | "console" | "checklist" };
};

export const AGENTS_PUBLIC: AgentPublic[] = [
  {
    "id": "kelly",
    "name": "KELLY",
    "role": "Conversation AI & AI Coordinator",
    "description": "Pintu utama komunikasi. Kelly memahami perintah, membagi pekerjaan ke tim, mengawasi progres, dan merangkum hasil.",
    "skills": [
      "Percakapan natural",
      "Analisis kebutuhan",
      "Pembagian tugas",
      "Laporan progres",
      "Rangkuman hasil"
    ],
    "workingLabel": "KELLY IS THINKING...",
    "activity": "COORDINATING",
    "look": {
      "shirt": "#e8e8e8",
      "pants": "#2a2a2a",
      "hair": "#1a1a1a",
      "skin": "#d9b99b",
      "accessory": "headset",
      "desk": "console"
    },
    "provider": "openrouter",
    "fallbackProvider": "gemini"
  },
  {
    "id": "raka",
    "name": "RAKA",
    "role": "Frontend Coder",
    "description": "Menulis HTML, CSS, JavaScript, React, dan Next.js dari nol. Membuat komponen, halaman, struktur folder, dan desain responsif.",
    "skills": [
      "HTML/CSS",
      "JavaScript",
      "React",
      "Next.js",
      "Komponen UI",
      "Responsive design"
    ],
    "workingLabel": "RAKA IS WRITING CODE...",
    "activity": "WRITING CODE",
    "look": {
      "shirt": "#3a3a3a",
      "pants": "#1c1c1c",
      "hair": "#111111",
      "skin": "#c99a76",
      "accessory": "glasses",
      "desk": "laptop"
    },
    "provider": "anthropic",
    "fallbackProvider": "openrouter"
  },
  {
    "id": "liana",
    "name": "LIANA",
    "role": "Bug Fixer & Debugging Engineer",
    "description": "Mendeteksi dan memperbaiki bug JavaScript, Python, PHP, HTML/CSS, dan Next.js. Membaca proyek ZIP, menemukan akar masalah, lalu menulis perbaikannya.",
    "skills": [
      "Debugging",
      "Analisis error log",
      "Perbaikan syntax",
      "Code review",
      "Analisis proyek ZIP",
      "Screenshot error"
    ],
    "workingLabel": "LIANA IS FIXING BUGS...",
    "activity": "FIXING BUG",
    "look": {
      "shirt": "#f2f2f2",
      "pants": "#333333",
      "hair": "#2b2b2b",
      "skin": "#e2c2a4",
      "accessory": "badge",
      "desk": "dual"
    },
    "provider": "openai",
    "fallbackProvider": "openrouter"
  },
  {
    "id": "misel",
    "name": "MISEL",
    "role": "3D Designer & UI/UX Specialist",
    "description": "Merancang UI/UX, layout dashboard, palet warna, konsep animasi, karakter 3D, dan menganalisis screenshot. Rancangannya diserahkan ke Raka.",
    "skills": [
      "UI design",
      "UX research",
      "Design system",
      "Konsep animasi",
      "Karakter 3D",
      "Analisis screenshot"
    ],
    "workingLabel": "MISEL IS DESIGNING...",
    "activity": "DESIGNING UI",
    "look": {
      "shirt": "#5a5a5a",
      "pants": "#202020",
      "hair": "#0d0d0d",
      "skin": "#f0d2b6",
      "accessory": "headset",
      "desk": "tablet"
    },
    "provider": "gemini",
    "fallbackProvider": "openrouter"
  },
  {
    "id": "bima",
    "name": "BIMA",
    "role": "Backend Engineer",
    "description": "Membangun REST API, database PostgreSQL, autentikasi, session, middleware, CRUD, upload file, dan backend Next.js yang terhubung ke database.",
    "skills": [
      "REST API",
      "PostgreSQL",
      "Auth & session",
      "Middleware",
      "CRUD",
      "Upload file"
    ],
    "workingLabel": "BIMA IS BUILDING BACKEND...",
    "activity": "BUILDING API",
    "look": {
      "shirt": "#d0d0d0",
      "pants": "#151515",
      "hair": "#202020",
      "skin": "#b9866a",
      "accessory": "tie",
      "desk": "servers"
    },
    "provider": "anthropic",
    "fallbackProvider": "openrouter"
  },
  {
    "id": "dimas",
    "name": "DIMAS",
    "role": "QA Tester & Quality Assurance",
    "description": "Menguji website dan hasil kerja Raka & Bima: tombol, navigasi, form, responsivitas, aksesibilitas, API, dan performa. Membuat laporan pengujian.",
    "skills": [
      "Static analysis",
      "Pengujian URL",
      "Aksesibilitas",
      "Performa",
      "Laporan QA",
      "Playwright plan"
    ],
    "workingLabel": "DIMAS IS TESTING...",
    "activity": "TESTING WEBSITE",
    "look": {
      "shirt": "#8a8a8a",
      "pants": "#262626",
      "hair": "#141414",
      "skin": "#d6a888",
      "accessory": "cap",
      "desk": "checklist"
    },
    "provider": "gemini",
    "fallbackProvider": "groq"
  }
];

export const AGENT_PUBLIC_BY_ID = Object.fromEntries(AGENTS_PUBLIC.map((a) => [a.id, a])) as Record<AgentId, AgentPublic>;

