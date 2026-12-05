"use client";

import { memo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy, Download } from "lucide-react";
import { toast } from "sonner";

type MdNode = { type: string; meta?: string | null; lang?: string | null; data?: { hProperties?: Record<string, unknown> }; children?: MdNode[] };

/** Plugin remark: teruskan atribut `path=...` dari info string code fence ke elemen HTML. */
function remarkCodeMeta() {
  return (tree: MdNode) => {
    const walk = (n: MdNode) => {
      if (n.type === "code") {
        const m = /path=("?)([^\s"]+)\1/.exec(n.meta ?? "");
        if (m) n.data = { ...(n.data ?? {}), hProperties: { ...(n.data?.hProperties ?? {}), "data-path": m[2] } };
      }
      n.children?.forEach(walk);
    };
    walk(tree);
  };
}

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) return textOf((node as { props: { children?: React.ReactNode } }).props.children);
  return "";
}

const EXT: Record<string, string> = { typescript: "ts", tsx: "tsx", javascript: "js", jsx: "jsx", python: "py", php: "php", html: "html", css: "css", json: "json", bash: "sh", sh: "sh", sql: "sql", markdown: "md", yaml: "yml" };

function CodeBlock({ children, className, path }: { children: React.ReactNode; className?: string; path?: string }) {
  const [copied, setCopied] = useState(false);
  const lang = /language-([\w-]+)/.exec(className ?? "")?.[1] ?? "text";
  const code = textOf(children).replace(/\n$/, "");
  const filename = path ?? `snippet.${EXT[lang] ?? "txt"}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Tidak dapat menyalin");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.split("/").pop() || "code.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-[#0c0c0c]">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-[#111] px-3 py-1.5">
        <span className="truncate font-mono text-[11px] text-muted">{path ?? lang}</span>
        <div className="flex shrink-0 items-center gap-1">
          <button onClick={copy} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] text-muted hover:bg-white/5 hover:text-white" aria-label="Salin kode">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Disalin" : "Copy"}
          </button>
          <button onClick={download} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] text-muted hover:bg-white/5 hover:text-white" aria-label="Unduh kode">
            <Download className="h-3.5 w-3.5" /> Download
          </button>
        </div>
      </div>
      <pre className="max-h-[520px] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed"><code className={className}>{children}</code></pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="prose-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkCodeMeta]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, node, ...rest }) => {
            const props = rest as Record<string, unknown>;
            const isBlock = /language-/.test(className ?? "") || String(children).includes("\n") || props["data-path"];
            if (!isBlock) return <code className={className}>{children}</code>;
            void node;
            return <CodeBlock className={className} path={props["data-path"] as string | undefined}>{children}</CodeBlock>;
          },
          a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
