import { ArrowUp } from "lucide-react"

export function PreviewComposer() {
  return (
    <div className="px-4 pb-4 sm:px-6 sm:pb-5">
      <div className="flex h-11 items-center justify-between gap-3 border border-border pr-2 pl-4">
        <span className="text-[13px] text-muted-foreground">Reply...</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-muted-foreground">
            Full access
          </span>
          <span className="flex size-6 items-center justify-center bg-primary text-primary-foreground">
            <ArrowUp className="size-3.5" />
          </span>
        </div>
      </div>
    </div>
  )
}
