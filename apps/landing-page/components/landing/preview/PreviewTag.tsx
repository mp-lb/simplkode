import { cn } from "@/lib/utils"

export function PreviewTag({
  repo = false,
  children,
}: {
  repo?: boolean
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "hidden shrink-0 px-1.5 py-0.5 font-mono text-[10px] sm:inline",
        repo
          ? "bg-primary text-primary-foreground"
          : "bg-secondary text-muted-foreground"
      )}
    >
      {children}
    </span>
  )
}
