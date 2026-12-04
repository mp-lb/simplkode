/** A picker's choices in the order it shows them, each in only one section. */
export interface PickerSections<T> {
  /** What the sidebar filters by. */
  readonly current: ReadonlyArray<T>
  /** What new chats were started with lately. */
  readonly recent: ReadonlyArray<T>
  /** Everything else. */
  readonly rest: ReadonlyArray<T>
}

/**
 * Splits a picker's choices into sections: the current filter's, then the
 * recent ones, then the rest, each choice only in the first it's in, and
 * none already picked. `keyOf` tells choices apart.
 */
export function pickerSections<T>(
  {
    current,
    recent,
    all,
  }: {
    current: ReadonlyArray<T>
    recent: ReadonlyArray<T>
    all: ReadonlyArray<T>
  },
  picked: ReadonlyArray<T>,
  keyOf: (choice: T) => string
): PickerSections<T> {
  const seen = new Set(picked.map(keyOf))

  const unseen = (choices: ReadonlyArray<T>) =>
    choices.filter((choice) => {
      const key = keyOf(choice)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

  return {
    current: unseen(current),
    recent: unseen(recent),
    rest: unseen(all),
  }
}
