export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="border border-input px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
      {children}
    </span>
  )
}
