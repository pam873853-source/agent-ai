export function ProsePage({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-32 md:px-8">
      <p className="font-mono text-xs tracking-[0.2em] text-muted">{eyebrow}</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
      <div className="prose-chat mt-10 space-y-4 text-[15px] [&_h2]:mt-10 [&_h2]:text-xl">{children}</div>
    </article>
  );
}
