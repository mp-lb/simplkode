/** The provider name and status line at the top of a floating card. */
export function CardHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 font-mono text-[11px] text-muted-foreground">
      {children}
    </div>
  )
}
