import { cn } from "@/lib/utils"

/** A bordered grid of short facts, three or four to a row on wide screens. */
export function FactGrid({
  columns = 3,
  className,
  children,
}: {
  columns?: 3 | 4
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "grid gap-px border border-border bg-border sm:grid-cols-2",
        columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4",
        className
      )}
    >
      {children}
    </div>
  )
}
