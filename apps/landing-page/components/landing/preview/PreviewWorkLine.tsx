export function PreviewWorkLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2 font-mono text-[11px] text-muted-foreground">
      {children}
    </p>
  )
}
