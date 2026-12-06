import { createElement } from "react"
import { dotmSquareFor } from "@/components/dotmSquareFor"
import { cn } from "@/lib/utils"

/**
 * A small dot-matrix loader for something that's working. Each key always
 * gets the same one of the loaders, so a chat keeps its own, and they run
 * independently rather than in step.
 */
export function WorkingLoader({
  className,
  label,
  loaderKey,
}: {
  className?: string
  label: string
  loaderKey: string
}) {
  return (
    <span className={cn("inline-flex text-muted-foreground", className)}>
      {createElement(dotmSquareFor(loaderKey), {
        animated: true,
        ariaLabel: label,
        dotSize: 2,
        size: 16,
      })}
    </span>
  )
}
