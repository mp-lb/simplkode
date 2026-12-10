import { loaderStepFrames } from "./loaderGrid"
import { scanLevels } from "./scanLevels"

/**
 * Each dot's brightness at a tick of the shared clock: a horizontal scan and
 * a vertical scan take turns, one step each.
 */
export function levelsForTick(tick: number): number[] {
  const step = Math.floor(tick / loaderStepFrames)
  const frame = tick - step * loaderStepFrames

  return scanLevels(frame, step % 2 === 0 ? "column" : "row")
}
