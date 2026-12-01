/**
 * The pin position for a chat dropped between two others (their positions,
 * or null at either end of the list): halfway between them, or one past the
 * end. Hidden chats keep theirs, so the order holds once a filter is off.
 */
export function pinPositionBetween(
  before: number | null,
  after: number | null
): number {
  if (before !== null && after !== null) return (before + after) / 2
  if (before !== null) return before + 1
  if (after !== null) return after - 1

  return 0
}
