import { loaderStepFrames } from "./loaderGrid"
import { modeForStep } from "./modeForStep"
import { scanLevels } from "./scanLevels"
import { spiralLevels } from "./spiralLevels"

/** Each dot's brightness at a tick of the shared clock. */
export function levelsForTick(tick: number): number[] {
  const step = Math.floor(tick / loaderStepFrames)
  const frame = tick - step * loaderStepFrames
  const mode = modeForStep(step)

  if (mode === "spiral") return spiralLevels(frame)

  return scanLevels(frame, mode === "horizontal_scan" ? "column" : "row")
}
