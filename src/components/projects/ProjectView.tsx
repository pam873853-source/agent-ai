"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import hljs from "highlight.js/lib/common";
import { ChevronRight, File, Folder, FolderOpen, Download, Plus, Trash2, Save, Pencil, Eye, Code2, ArrowLeft, Copy, TestTube2, Wrench, X } from "lucide-react";
import { api, fmtBytes, timeAgo } from "@/lib/client";
import { Button, Card, Empty, Input, Label, Modal, Skeleton } from "@/components/ui";

type FileMeta = { path: string; size: number; lines: number; updatedAt: string; createdByAgent?: string | null };
type Project = { id: string; name: string; description: string; source: string; updatedAt: string };
type Node = { name: string; path: string; children?: Node[]; file?: FileMeta };

function buildTree(files: FileMeta[]): Node[] {
  const root: Node = { name: "", path: "", children: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let cur = root;
    parts.forEach((part, i) => {
      const p = parts.slice(0, i + 1).join("/");
      if (i === parts.length - 1) cur.children!.push({ name: part, path: p, file: f });
      else {
        let next = cur.children!.find((c) => c.children && c.name === part);
        if (!next) { next = { name: part, path: p, children: [] }; cur.children!.push(next); }
        cur = next;
      }
    });
  }
  const sort = (n: Node[]): Node[] => n.sort((a, b) => (a.children ? 0 : 1) - (b.children ? 0 : 1) || a.name.localeCompare(b.name)).map((x) => (x.children ? { ...x, children: sort(x.children) } : x));
  return sort(root.children!);
}

const LANG: Record<string, string> = { ts: "typescript", tsx: "typescript", js: "javascript", jsx: "javascript", mjs: "javascript", py: "python", php: "php", html: "xml", htm: "xml", css: "css", scss: "scss", json: "json", md: "markdown", sql: "sql", yml: "yaml", yaml: "yaml", sh: "bash", go: "go", rs: "rust", java: "java", rb: "ruby", c: "c", cpp: "cpp", cs: "csharp", kt: "kotlin", xml: "xml", svg: "xml" };

function TreeView({ nodes, selected, onSelect, depth = 0, onDeleteFolder }: { nodes: Node[]; selected: string | null; onSelect: (p: string) => void; depth?: number; onDeleteFolder: (p: string) => void }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <ul>
      {nodes.map((n) => {
        if (n.children) {
          const isOpen = open[n.path] ?? depth < 1;
          return (
            <li key={n.path}>
              <div className="group flex items-center">
                <button onClick={() => setOpen((o) => ({ ...o, [n.path]: !isOpen }))} className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pr-2 text-left text-[13px] text-neutral-300 hover:bg-white/[0.04]" style={{ paddingLeft: 8 + depth * 14 }}>
                  <ChevronRight className={`h-3 w-3 shrink-0 text-faint transition-transform ${isOpen ? "rotate-90" : ""}`} />
                  {isOpen ? <FolderOpen className="h-3.5 w-3.5 shrink-0 text-muted" /> : <Folder className="h-3.5 w-3.5 shrink-0 text-muted" />}
                  <span className="truncate">{n.name}</span>
                </button>
                <button onClick={() => onDeleteFolder(n.path)} className="mr-1 hidden h-6 w-6 place-items-center rounded text-faint hover:text-red-300 group-hover:grid" aria-label={`Hapus folder ${n.name}`}><Trash2 className="h-3 w-3" /></button>
              </div>
              {isOpen && <TreeView nodes={n.children} selected={selected} onSelect={onSelect} depth={depth + 1} onDeleteFolder={onDeleteFolder} />}
            </li>
          );
        }
        return (
          <li key={n.path}>
            <button onClick={() => onSelect(n.path)} className={`flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-[13px] ${selected === n.path ? "bg-white/[0.08] text-white" : "text-muted hover:bg-white/[0.04] hover:text-white"}`} style={{ paddingLeft: 22 + depth * 14 }}>
              <File className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{n.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ProjectView({ id }: { id: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<FileMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<"view" | "edit" | "preview">("view");
  const [saving, setSaving] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [treeOpen, setTreeOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ project: Project; files: FileMeta[] }>(`/api/projects/${id}`);
      setProject(r.project);
      setFiles(r.files);
      return r.files;
    } catch (e) {
      setError((e as Error).message);
      return [];
    }
  }, [id]);

  const openFile = useCallback(async (path: string) => {
    setSel(path);
    setContent(null);
    setMode("view");
    setTreeOpen(false);
    try {
      const r = await api<{ file: { content: string } }>(`/api/projects/${id}/files?path=${encodeURIComponent(path)}`);
      setContent(r.file.content);
      setDraft(r.file.content);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load().then((fs) => {
      const first = fs.find((f) => /(^|\/)(index\.html|page\.tsx|README\.md)$/i.test(f.path)) ?? fs[0];
      if (first) openFile(first.path);
    });
  }, [load, openFile]);

  const tree = useMemo(() => buildTree(files ?? []), [files]);
  const ext = sel?.split(".").pop()?.toLowerCase() ?? "";
  const highlighted = useMemo(() => {
    if (content === null) return "";
    if (content.length > 200_000) return content.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    const lang = LANG[ext];
    try {
      return lang && hljs.getLanguage(lang) ? hljs.highlight(content, { language: lang }).value : hljs.highlightAuto(content).value;
    } catch {
      return content.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    }
  }, [content, ext]);

  async function save() {
    if (!sel) return;
    setSaving(true);
    try {
      await api(`/api/projects/${id}/files`, { method: "PUT", json: { path: sel, content: draft } });
      setContent(draft);
      setMode("view");
      toast.success("File disimpan");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function delFile(path: string, folder = false) {
    if (!confirm(`Hapus ${folder ? "folder" : "file"} ${path}?`)) return;
    try {
      await api(`/api/projects/${id}/files?path=${encodeURIComponent(folder ? path + "/" : path)}`, { method: "DELETE" });
      toast.success("Dihapus");
      if (sel === path || (folder && sel?.startsWith(path + "/"))) { setSel(null); setContent(null); }
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  async function createFile(e: React.FormEvent) {
    e.preventDefault();
    const p = newPath.trim().replace(/^\/+/, "");
    if (!p) return;
    try {
      await api(`/api/projects/${id}/files`, { method: "PUT", json: { path: p, content: "" } });
      setNewOpen(false);
      setNewPath("");
      await load();
      await openFile(p);
      setMode("edit");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  if (error) return <div className="p-6"><Card><Empty title="Proyek tidak dapat dibuka" desc={error} action={<Link href="/projects" className="text-sm underline">Kembali ke Projects</Link>} /></Card></div>;

  const canPreview = ext === "html" || ext === "htm";
  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 md:px-6">
        <Link href="/projects" className="grid h-8 w-8 place-items-center rounded-md border border-line text-muted hover:text-white" aria-label="Kembali"><ArrowLeft className="h-4 w-4" /></Link>
        <div className="min-w-0 flex-1">
          {project ? <h1 className="truncate font-semibold">{project.name}</h1> : <Skeleton className="h-5 w-40" />}
          {project && <p className="truncate text-xs text-muted">{files?.length ?? 0} file · {project.source} · diperbarui {timeAgo(project.updatedAt)}</p>}
        </div>
        <Link href={`/workspace?agent=dimas`} className="hidden h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:text-white sm:inline-flex"><TestTube2 className="h-3.5 w-3.5" /> Tes dengan Dimas</Link>
        <Link href={`/workspace?agent=liana`} className="hidden h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:text-white sm:inline-flex"><Wrench className="h-3.5 w-3.5" /> Perbaiki dengan Liana</Link>
        <Button size="sm" onClick={() => setNewOpen(true)}><Plus className="h-3.5 w-3.5" /> File</Button>
        <a href={`/api/projects/${id}/download`} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-black hover:bg-neutral-200"><Download className="h-3.5 w-3.5" /> ZIP</a>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <aside className={`absolute inset-y-0 left-0 z-20 w-[260px] overflow-y-auto border-r border-line bg-sidebar p-2 transition-transform md:static md:translate-x-0 ${treeOpen ? "translate-x-0" : "-translate-x-full"}`} aria-label="File tree">
          <p className="px-2 pb-2 pt-1 font-mono text-[10px] tracking-widest text-faint">FILES</p>
          {files === null && <div className="space-y-1.5 p-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-5" />)}</div>}
          {files?.length === 0 && <p className="px-2 py-4 text-xs text-faint">Proyek kosong. Tambahkan file atau minta agent membuatnya.</p>}
          <TreeView nodes={tree} selected={sel} onSelect={openFile} onDeleteFolder={(p) => delFile(p, true)} />
        </aside>
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
            <button onClick={() => setTreeOpen((o) => !o)} className="grid h-8 w-8 place-items-center rounded-md border border-line md:hidden" aria-label="Tampilkan file tree">{treeOpen ? <X className="h-4 w-4" /> : <Folder className="h-4 w-4" />}</button>
            <p className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{sel ?? "Pilih file"}</p>
            {sel && content !== null && (
              <div className="flex items-center gap-1">
                <div className="flex rounded-lg border border-line p-0.5">
                  <button onClick={() => setMode("view")} className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] ${mode === "view" ? "bg-white/10 text-white" : "text-muted"}`}><Code2 className="h-3 w-3" /> Kode</button>
                  <button onClick={() => setMode("edit")} className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] ${mode === "edit" ? "bg-white/10 text-white" : "text-muted"}`}><Pencil className="h-3 w-3" /> Edit</button>
                  {canPreview && <button onClick={() => setMode("preview")} className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] ${mode === "preview" ? "bg-white/10 text-white" : "text-muted"}`}><Eye className="h-3 w-3" /> Preview</button>}
                </div>
                <button onClick={() => navigator.clipboard.writeText(content).then(() => toast.success("Disalin"))} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:text-white" aria-label="Salin isi file"><Copy className="h-3.5 w-3.5" /></button>
                <button onClick={() => delFile(sel)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:text-red-300" aria-label="Hapus file"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-auto bg-[#0b0b0b]">
            {!sel && files && files.length > 0 && <Empty title="Pilih file dari tree" />}
            {sel && content === null && <div className="space-y-2 p-4">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-4" />)}</div>}
            {sel && content !== null && mode === "view" && (
              <div className="flex min-w-max font-mono text-[12.5px] leading-[1.6]">
                <pre aria-hidden className="select-none border-r border-line px-3 py-4 text-right text-faint">{content.split("\n").map((_, i) => i + 1).join("\n")}</pre>
                <pre className="px-4 py-4"><code className="hljs" dangerouslySetInnerHTML={{ __html: highlighted }} /></pre>
              </div>
            )}
            {sel && content !== null && mode === "edit" && (
              <div className="flex h-full flex-col">
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} className="min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-[12.5px] leading-[1.6] text-neutral-200 outline-none" aria-label="Editor file"
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); }
                    if (e.key === "Tab") { e.preventDefault(); const t = e.currentTarget; const s = t.selectionStart; setDraft(draft.slice(0, s) + "  " + draft.slice(t.selectionEnd)); requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 2; }); }
                  }}
                />
                <div className="flex items-center justify-between border-t border-line px-3 py-2">
                  <span className="text-[11px] text-faint">{draft !== content ? "Perubahan belum disimpan" : "Tidak ada perubahan"} · Ctrl/⌘+S</span>
                  <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => { setDraft(content); setMode("view"); }}>Batal</Button><Button size="sm" variant="primary" onClick={save} loading={saving} disabled={draft === content}><Save className="h-3.5 w-3.5" /> Simpan</Button></div>
                </div>
              </div>
            )}
            {sel && content !== null && mode === "preview" && (
              <iframe title={`Preview ${sel}`} srcDoc={content} sandbox="allow-scripts" className="h-full w-full bg-white" />
            )}
          </div>
          {sel && files && (
            <div className="flex h-7 shrink-0 items-center gap-3 border-t border-line px-3 font-mono text-[10px] text-faint">
              {(() => { const f = files.find((x) => x.path === sel); return f ? <><span>{fmtBytes(f.size)}</span><span>{f.lines} baris</span><span>{LANG[ext] ?? ext}</span>{f.createdByAgent && <span>oleh {f.createdByAgent.toUpperCase()}</span>}</> : null; })()}
            </div>
          )}
        </section>
      </div>
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="File baru">
        <form onSubmit={createFile} className="space-y-4">
          <div><Label htmlFor="np" hint="mis. src/app/page.tsx">Path file</Label><Input id="np" value={newPath} onChange={(e) => setNewPath(e.target.value)} placeholder="index.html" autoFocus /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setNewOpen(false)}>Batal</Button><Button type="submit" variant="primary">Buat</Button></div>
        </form>
      </Modal>
    </div>
  );
}
