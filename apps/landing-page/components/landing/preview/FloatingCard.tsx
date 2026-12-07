import { cn } from "@/lib/utils"

/** A notification card floating over the app preview on wide screens. */
export function FloatingCard({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "absolute hidden border border-border bg-popover p-4 shadow-2xl shadow-black/70 xl:block",
        className
      )}
    >
      {children}
    </div>
  )
}
