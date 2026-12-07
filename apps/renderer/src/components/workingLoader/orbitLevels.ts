import { loaderGridSize, loaderLevels } from "./loaderGrid"
import { perimeterIndexes } from "./perimeterIndexes"

const edge = perimeterIndexes()

/** Frames the waiting dot spends on each edge dot, so it moves slowly. */
const framesPerDot = 2

/**
 * Each dot's brightness while a single dot travels clockwise round the
 * grid's edge, for something that's waiting rather than working.
 */
export function orbitLevels(tick: number): number[] {
  const levels: number[] = Array.from(
    { length: loaderGridSize ** 2 },
    () => loaderLevels.off
  )

  const index = edge[Math.floor(tick / framesPerDot) % edge.length]

  if (index !== undefined) levels[index] = loaderLevels.lit

  return levels
}
