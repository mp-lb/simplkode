import { usePrefersReducedMotion } from "@/components/ui-states/dotmatrix-hooks"
import { cn } from "@/lib/utils"
import { levelsForTick } from "./levelsForTick"
import { loaderGridSize } from "./loaderGrid"
import { orbitLevels } from "./orbitLevels"
import { useLoaderTick } from "./useLoaderTick"

/**
 * A small dot grid for something that's working. Every loader on screen
 * moves in perfect step, switching between a horizontal scan, a vertical
 * scan and, now and then, a spiral. While `waiting` (on work it started), a
 * single dot travels slowly round the edge instead.
 */
export function WorkingLoader({
  className,
  label,
  waiting = false,
}: {
  className?: string
  label: string
  waiting?: boolean
}) {
  const reducedMotion = usePrefersReducedMotion()
  const clock = useLoaderTick()
  const tick = reducedMotion ? 0 : clock
  const levels = waiting ? orbitLevels(tick) : levelsForTick(tick)

  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "inline-grid size-3.5 gap-[2px] text-muted-foreground",
        className
      )}
      style={{ gridTemplateColumns: `repeat(${loaderGridSize}, 1fr)` }}
    >
      {levels.map((opacity, index) => (
        <span
          key={index}
          className="rounded-full bg-current transition-opacity duration-75"
          style={{ opacity }}
        />
      ))}
    </span>
  )
}
