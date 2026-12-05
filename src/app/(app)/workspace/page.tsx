import type { Metadata } from "next";
import { Suspense } from "react";
import { Workspace } from "@/components/chat/Workspace";

export const metadata: Metadata = { title: "Chat Workspace" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="p-6"><div className="skeleton h-[60vh]" /></div>}>
      <Workspace />
    </Suspense>
  );
}
