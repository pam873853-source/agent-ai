"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileArchive, FileCode2, FileImage, FileText, Upload, Trash2, Download, FolderOpen, HardDrive } from "lucide-react";
import { api, fmtBytes, timeAgo } from "@/lib/client";
import { Button, Card, Empty, Progress, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/shell/AppShell";

type F = { id: string; name: string; kind: "zip" | "image" | "code" | "log"; size: number; mime: string; projectId: string | null; createdAt: string };
const ICON = { zip: FileArchive, image: FileImage, code: FileCode2, log: FileText };
const FILTERS = ["all", "zip", "image", "code", "log"] as const;

export default function FilesPage() {
  const [files, setFiles] = useState<F[] | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const load = () => api<{ files: F[] }>("/api/files/upload").then((r) => setFiles(r.files)).catch((e) => { toast.error(e.message); setFiles([]); });
  useEffect(() => { load(); }, []);

  function upload(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      let d: { error?: string; file?: F; report?: { files: number; skipped: number } } = {};
      try { d = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 300) return toast.error(d.error || "Upload gagal");
      toast.success(d.report ? `ZIP aman diekstrak: ${d.report.files} file${d.report.skipped ? `, ${d.report.skipped} dilewati` : ""}` : "File diunggah");
      load();
    };
    xhr.onerror = () => { setProgress(null); toast.error("Koneksi terputus"); };
    xhr.send(fd);
    if (ref.current) ref.current.value = "";
  }
  async function del(f: F) {
    if (!confirm(`Hapus ${f.name}? Proyek hasil ekstraksi tetap tersimpan.`)) return;
    try {
      await api(`/api/files/${f.id}`, { method: "DELETE" });
      setFiles((x) => x?.filter((y) => y.id !== f.id) ?? null);
      toast.success("File dihapus");
    } catch (e) { toast.error((e as Error).message); }
  }
  const shown = files?.filter((f) => filter === "all" || f.kind === filter);
  const total = files?.reduce((s, f) => s + f.size, 0) ?? 0;

  return (
    <div className="mx-auto max-w-[1400px] p-4 md:p-6">
      <PageHeader title="File Manager" desc="File yang Anda unggah. ZIP divalidasi (zip-slip, zip bomb, ekstensi berbahaya) sebelum diekstrak menjadi proyek." actions={<><input ref={ref} type="file" hidden accept=".zip,image/*,.txt,.log,.js,.ts,.tsx,.jsx,.py,.php,.html,.css,.json,.md,.sql" onChange={(e) => upload(e.target.files)} /><Button variant="primary" onClick={() => ref.current?.click()} loading={progress !== null}><Upload className="h-4 w-4" /> Upload</Button></>} />
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        className={`mb-5 rounded-xl border border-dashed p-6 text-center transition-colors ${drag ? "border-white/60 bg-white/[0.04]" : "border-line"}`}
      >
        <Upload className="mx-auto h-5 w-5 text-muted" />
        <p className="mt-2 text-sm">Seret & lepas file ke sini</p>
        <p className="mt-1 text-xs text-faint">ZIP, gambar, kode, atau log</p>
        {progress !== null && <div className="mx-auto mt-4 max-w-xs"><Progress value={progress} /><p className="mt-1 font-mono text-[11px] text-muted">{progress}%</p></div>}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-line p-0.5">
          {FILTERS.map((f) => <button key={f} onClick={() => setFilter(f)} className={`h-7 rounded-md px-3 text-xs capitalize ${filter === f ? "bg-white/10 text-white" : "text-muted hover:text-white"}`}>{f === "all" ? "Semua" : f}</button>)}
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted"><HardDrive className="h-3.5 w-3.5" /> {files?.length ?? 0} file · {fmtBytes(total)}</span>
      </div>
      <Card className="overflow-hidden">
        {files === null && <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>}
        {shown?.length === 0 && <Empty icon={<FolderOpen className="h-5 w-5" />} title="Belum ada file" desc="Unggah file untuk dianalisis agent." />}
        {!!shown?.length && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-faint"><th className="px-4 py-3 font-medium">Nama</th><th className="px-4 py-3 font-medium">Tipe</th><th className="px-4 py-3 font-medium">Ukuran</th><th className="px-4 py-3 font-medium">Diunggah</th><th className="px-4 py-3" /></tr></thead>
              <tbody>
                {shown.map((f) => {
                  const I = ICON[f.kind] ?? FileText;
                  return (
                    <tr key={f.id} className="border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                      <td className="px-4 py-3"><span className="flex items-center gap-2.5"><I className="h-4 w-4 shrink-0 text-muted" /><span className="truncate">{f.name}</span></span></td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{f.kind}</td>
                      <td className="px-4 py-3 text-xs text-muted">{fmtBytes(f.size)}</td>
                      <td className="px-4 py-3 text-xs text-muted">{timeAgo(f.createdAt)}</td>
                      <td className="px-4 py-3">
                        <span className="flex justify-end gap-1">
                          {f.projectId && <Link href={`/projects/${f.projectId}`} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted hover:bg-white/5 hover:text-white"><FolderOpen className="h-3.5 w-3.5" /> Proyek</Link>}
                          <a href={`/api/files/${f.id}`} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-white/5 hover:text-white" aria-label={`Unduh ${f.name}`}><Download className="h-4 w-4" /></a>
                          <button onClick={() => del(f)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-red-500/10 hover:text-red-300" aria-label={`Hapus ${f.name}`}><Trash2 className="h-4 w-4" /></button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
