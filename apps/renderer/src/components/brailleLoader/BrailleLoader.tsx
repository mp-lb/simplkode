import { usePrefersReducedMotion } from "@/components/ui-states/dotmatrix-hooks"
import { cn } from "@/lib/utils"
import { brailleFrames } from "./brailleFrames"
import { useBrailleTick } from "./useBrailleTick"

/**
 * A braille dot circling its cell, for something that's waiting rather than
 * working. Every one on screen moves in step; with reduced motion it holds
 * still.
 */
export function BrailleLoader({
  className,
  label,
}: {
  className?: string
  label: string
}) {
  const reducedMotion = usePrefersReducedMotion()
  const tick = useBrailleTick()
  const frame = brailleFrames[(reducedMotion ? 0 : tick) % brailleFrames.length]

  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "inline-flex size-3.5 items-center justify-center font-mono text-sm leading-none text-muted-foreground",
        className
      )}
    >
      <span aria-hidden>{frame}</span>
    </span>
  )
}
