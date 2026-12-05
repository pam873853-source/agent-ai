"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui";

export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-10" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-md text-faint hover:text-white" aria-label={show ? "Sembunyikan password" : "Tampilkan password"}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function passwordIssues(p: string) {
  const out: string[] = [];
  if (p.length < 8) out.push("minimal 8 karakter");
  if (!/[a-zA-Z]/.test(p)) out.push("mengandung huruf");
  if (!/[0-9]/.test(p)) out.push("mengandung angka");
  return out;
}
