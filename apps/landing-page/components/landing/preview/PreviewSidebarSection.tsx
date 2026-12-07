export function PreviewSidebarSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="pt-3 pb-2">
      <h3 className="px-4 pb-1.5 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}
