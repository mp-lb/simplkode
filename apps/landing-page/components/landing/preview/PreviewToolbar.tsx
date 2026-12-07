import { StatusSquare } from "./StatusSquare"

export function PreviewToolbar() {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-border px-4 font-mono text-[11px] text-muted-foreground">
      <div className="flex items-center gap-5">
        <span className="text-foreground">+ New chat</span>
        <span>Search</span>
      </div>
      <div className="flex items-center gap-5">
        <span className="hidden md:inline">CPU 14%</span>
        <span className="hidden md:inline">MEM 52%</span>
        <span className="hidden md:inline">1.3 GB</span>
        <span className="flex items-center gap-1.5 text-foreground">
          <StatusSquare />
          Remote
        </span>
      </div>
    </div>
  )
}
