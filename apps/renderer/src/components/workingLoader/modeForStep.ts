import type { LoaderMode } from "./LoaderMode"

/**
 * The mode for a step: the two scans take turns, and about one step in five
 * is a spiral instead. It depends only on the step, so every loader agrees.
 */
export function modeForStep(step: number): LoaderMode {
  const scramble = Math.imul(step, 2654435761) >>> 0

  if (scramble % 5 === 0) return "spiral"

  return step % 2 === 0 ? "horizontal_scan" : "vertical_scan"
}
