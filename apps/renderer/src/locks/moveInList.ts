/** The list with the item at `from` moved to `to`. */
export function moveInList<A>(
  items: ReadonlyArray<A>,
  from: number,
  to: number
): ReadonlyArray<A> {
  const moved = items[from]
  if (moved === undefined || from === to) return items
  const rest = items.filter((_, index) => index !== from)
  return [...rest.slice(0, to), moved, ...rest.slice(to)]
}
