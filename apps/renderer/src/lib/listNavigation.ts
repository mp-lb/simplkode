type StepOptions = {
  /** Past one end, carry on from the other, rather than stopping. */
  readonly cycle?: boolean
}

function step<T>(
  list: ReadonlyArray<T>,
  current: T | null,
  by: 1 | -1,
  { cycle = false }: StepOptions
): T | null {
  if (list.length === 0) return null

  const index = current === null ? -1 : list.indexOf(current)
  if (index === -1) return by === 1 ? list[0]! : list.at(-1)!

  const next = index + by
  if (cycle) return list[(next + list.length) % list.length]!

  return list[next] ?? null
}

/**
 * Moving through a list, such as the chats the sidebar's keys reach. With
 * no current item, or one not in the list, next starts at the head and
 * previous at the tail.
 */
export const listNavigation = {
  getHead: <T>(list: ReadonlyArray<T>): T | null => list[0] ?? null,
  getTail: <T>(list: ReadonlyArray<T>): T | null => list.at(-1) ?? null,
  getNext: <T>(
    list: ReadonlyArray<T>,
    current: T | null,
    options: StepOptions = {}
  ): T | null => step(list, current, 1, options),
  getPrev: <T>(
    list: ReadonlyArray<T>,
    current: T | null,
    options: StepOptions = {}
  ): T | null => step(list, current, -1, options),
}
