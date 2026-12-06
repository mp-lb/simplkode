import { loaderGridSize, loaderLevels } from "./loaderGrid"

const lastIndex = loaderGridSize - 1

/** Bounces a line from one edge to the other and back. */
const linePosition = (frame: number) => {
  const period = lastIndex * 2
  const position = ((frame % period) + period) % period

  return position <= lastIndex ? position : period - position
}

/**
 * Each dot's brightness while a line sweeps across the grid: columns for a
 * horizontal scan, rows for a vertical one, with a faint trail behind it.
 */
export function scanLevels(frame: number, axis: "column" | "row"): number[] {
  const lit = linePosition(frame)
  const trail = linePosition(frame - 1)

  return Array.from({ length: loaderGridSize ** 2 }, (_, index) => {
    const line =
      axis === "column"
        ? index % loaderGridSize
        : Math.floor(index / loaderGridSize)

    if (line === lit) return loaderLevels.lit
    if (line === trail) return loaderLevels.trail

    return loaderLevels.off
  })
}
