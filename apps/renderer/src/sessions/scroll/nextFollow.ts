import type { ScrollIntent } from "./ScrollIntent"

// How close to the bottom always counts as at the bottom, in pixels.
const SLACK = 40
// How close moving down has to get to hand following back, in pixels.
const HANDBACK = 100

/**
 * Whether the transcript follows the newest entry after a scroll. Reaching
 * the bottom always follows again, and so does moving down to near it; only
 * the person moving away releases it, so the app's own scrolling and layout
 * shifts never take control from them.
 */
export function nextFollow(
  following: boolean,
  { distance, intent }: { distance: number; intent: ScrollIntent }
): boolean {
  if (distance <= SLACK) return true
  if (intent === "down" && distance <= HANDBACK) return true
  // Moving down never lets go: streamed growth can briefly leave the bottom.
  if (intent === "up" || intent === "unknown") return false
  return following
}
