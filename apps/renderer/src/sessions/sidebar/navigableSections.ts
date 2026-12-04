import type { ListedSection } from "./ListedSection"

/**
 * The sections the selection moves through, with rows, in sidebar order:
 * the open ones, so the keys never open a collapsed one (Archived can hold
 * hundreds of chats). When every section with rows is collapsed, Idle and
 * Working instead, even collapsed, so there's still somewhere to go. Needs
 * attention is never one: a chat there leaves it once opened, so stepping
 * through it would skip about; mod+y reaches it instead.
 */
export function navigableSections(
  sections: ReadonlyArray<ListedSection>
): ReadonlyArray<ListedSection> {
  const withRows = sections.filter(
    ({ id, rows }) => id !== "attention" && rows.length > 0
  )

  const open = withRows.filter((section) => section.open)
  if (open.length > 0) return open

  return withRows.filter(({ id }) => id === "idle" || id === "working")
}
