import type { SectionId } from "./SectionId"

/** A sidebar section as the selection sees it. */
type ListedSection = {
  readonly id: SectionId
  /** Its rows' ids, in order. */
  readonly rows: ReadonlyArray<string>
  readonly open: boolean
}

/**
 * The row to select when the list starts afresh, as when the filter
 * changes: the first in an open section; failing that, the first in Idle or
 * Working, even collapsed; failing that, none, for a new chat. Needs
 * attention isn't part of the list (it sits above the filters), so it's
 * passed over.
 */
export function firstChat(
  sections: ReadonlyArray<ListedSection>
): string | null {
  const listed = sections.filter(({ id }) => id !== "attention")

  const inOpen = listed.find((section) => section.open && section.rows[0])
  if (inOpen) return inOpen.rows[0]!

  const active = listed.find(
    ({ id, rows }) => (id === "idle" || id === "working") && rows[0]
  )

  return active ? active.rows[0]! : null
}
