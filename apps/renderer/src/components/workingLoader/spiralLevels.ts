import { loaderGridSize, loaderLevels } from "./loaderGrid"
import { perimeterIndexes } from "./perimeterIndexes"

const edge = perimeterIndexes()
const snakeLength = 3

/**
 * Each dot's brightness while two snakes chase each other clockwise round
 * the grid's edge, on opposite sides.
 */
export function spiralLevels(frame: number): number[] {
  const levels: number[] = Array.from(
    { length: loaderGridSize ** 2 },
    () => loaderLevels.off
  )

  for (const offset of [0, edge.length / 2]) {
    for (let segment = 0; segment < snakeLength; segment++) {
      const position =
        (((frame + offset - segment) % edge.length) + edge.length) % edge.length

      const index = edge[position]

      if (index !== undefined)
        levels[index] = segment === 0 ? loaderLevels.lit : loaderLevels.trail
    }
  }

  return levels
}
