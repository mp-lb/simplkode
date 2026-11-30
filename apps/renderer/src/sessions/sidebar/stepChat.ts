/**
 * The row (chat or draft) `step` places from `current` in the sidebar's order, stopping at
 * the ends. With nothing selected, moving down starts at the top and moving
 * up at the bottom.
 */
export function stepChat<Id extends string>(
  ids: ReadonlyArray<Id>,
  current: Id | null,
  step: 1 | -1
): Id | null {
  if (ids.length === 0) return null

  const index = current === null ? -1 : ids.indexOf(current)
  if (index === -1) return step === 1 ? ids[0]! : ids[ids.length - 1]!

  return ids[Math.min(Math.max(index + step, 0), ids.length - 1)]!
}
