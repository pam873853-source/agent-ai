"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FolderKanban, Plus, Upload, Trash2, Download, Bot, FileArchive, PencilLine } from "lucide-react";
import { api, fmtBytes, timeAgo } from "@/lib/client";
import { Button, Card, Empty, Input, Label, Modal, Skeleton, Textarea } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

type P = { id: string; name: string; description: string; source: string; createdAt: string; updatedAt: string; fileCount: number; totalSize: number };

export default function ProjectsPage() {
  const [items, setItems] = useState<P[] | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = () => api<{ projects: P[] }>("/api/projects").then((r) => setItems(r.projects)).catch((e) => { toast.error(e.message); setItems([]); });
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Nama proyek wajib diisi");
    setBusy(true);
    try {
      const r = await api<{ project: { id: string } }>("/api/projects", { method: "POST", json: { name, description: desc } });
      toast.success("Proyek dibuat");
      window.location.assign(`/projects/${r.project.id}`);
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }
  async function uploadZip(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const res = await fetch("/api/files/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Upload gagal");
      if (!d.file.projectId) throw new Error("File bukan ZIP proyek");
      toast.success(`ZIP diekstrak: ${d.report.files} file`);
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function del(p: P) {
    if (!confirm(`Hapus proyek “${p.name}” beserta seluruh file?`)) return;
    try {
      await api(`/api/projects/${p.id}`, { method: "DELETE" });
      setItems((x) => x?.filter((y) => y.id !== p.id) ?? null);
      toast.success("Proyek dihapus");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const srcIcon = (s: string) => (s === "upload" ? FileArchive : s === "manual" ? PencilLine : Bot);

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader
        title="Projects"
        desc="Proyek dibuat otomatis dari hasil kerja agent, dari ZIP yang diunggah, atau secara manual."
        actions={
          <>
            <input ref={fileRef} type="file" accept=".zip" hidden onChange={(e) => uploadZip(e.target.files?.[0])} />
            <Button onClick={() => fileRef.current?.click()} loading={uploading}><Upload className="h-4 w-4" /> Upload ZIP</Button>
            <Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Proyek baru</Button>
          </>
        }
      />
      {items === null && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>}
      {items?.length === 0 && (
        <Card><Empty icon={<FolderKanban className="h-5 w-5" />} title="Belum ada proyek" desc="Minta Raka membuat website di Chat Workspace, unggah ZIP, atau buat proyek kosong." action={<Link href="/workspace" className="inline-flex h-9 items-center rounded-lg bg-white px-4 text-sm font-medium text-black">Buka Chat Workspace</Link>} /></Card>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items?.map((p) => {
          const Icon = srcIcon(p.source);
          return (
            <Card key={p.id} className="group flex flex-col p-5 transition-colors hover:border-line-strong">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/projects/${p.id}`} className="min-w-0">
                  <h2 className="truncate font-semibold group-hover:underline">{p.name}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description || "Tanpa deskripsi"}</p>
                </Link>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[10px] text-muted"><Icon className="h-3 w-3" />{p.source}</span>
              </div>
              <div className="mt-auto flex items-center justify-between pt-5 text-xs text-faint">
                <span>{p.fileCount} file · {fmtBytes(p.totalSize)} · {timeAgo(p.updatedAt)}</span>
                <span className="flex gap-1">
                  <a href={`/api/projects/${p.id}/download`} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-white/5 hover:text-white" aria-label="Unduh ZIP" title="Unduh ZIP"><Download className="h-4 w-4" /></a>
                  <button onClick={() => del(p)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-red-500/10 hover:text-red-300" aria-label="Hapus proyek"><Trash2 className="h-4 w-4" /></button>
                </span>
              </div>
            </Card>
          );
        })}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Proyek baru">
        <form onSubmit={create} className="space-y-4">
          <div><Label htmlFor="pn">Nama</Label><Input id="pn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Website toko" autoFocus /></div>
          <div><Label htmlFor="pd" hint="Opsional">Deskripsi</Label><Textarea id="pd" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button><Button type="submit" variant="primary" loading={busy}>Buat proyek</Button></div>
        </form>
      </Modal>
    </div>
  );
}
