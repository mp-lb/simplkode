import type { ScrollIntent } from "./ScrollIntent"

/**
 * Whether the transcript follows the newest entry after a scroll. Reaching
 * the bottom always follows again; only the person moving away releases it,
 * so the app's own scrolling and layout shifts never take control from them.
 */
export function nextFollow(
  following: boolean,
  { atBottom, intent }: { atBottom: boolean; intent: ScrollIntent }
): boolean {
  if (atBottom) return true
  // Moving down never lets go: streamed growth can briefly leave the bottom.
  if (intent === "up" || intent === "unknown") return false
  return following
}
