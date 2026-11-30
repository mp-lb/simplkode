import { LoaderCircle } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Starts the spin at the page's time zero, so every spinner on screen turns
 * in step however late it appears.
 */
const syncSpin = (element: SVGSVGElement | null) => {
  for (const animation of element?.getAnimations() ?? [])
    animation.startTime = 0
}

/** A spinning loader; all spinners turn together. */
export function Spinner({
  className,
  label,
}: {
  className?: string
  label: string
}) {
  return (
    <LoaderCircle
      ref={syncSpin}
      aria-label={label}
      className={cn("animate-spin", className)}
    />
  )
}
