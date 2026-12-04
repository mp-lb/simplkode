import type { ReactNode } from "react"

/**
 * One part of a new chat's setup, such as its repos: a small heading over
 * its items, or `empty` when there are none.
 */
export function DraftSection({
  title,
  empty,
  isEmpty,
  children,
  actions,
  footer,
}: {
  title: string
  /** What shows when there are no items, such as "No repos". */
  empty: string
  isEmpty: boolean
  children: ReactNode
  /** Controls after the items, such as "Add repo". */
  actions?: ReactNode
  /** Controls below the items row, such as the worktrees checkbox. */
  footer?: ReactNode
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <h2 className="text-xs font-medium text-muted-foreground">{title}</h2>
      <div className="flex min-h-7 flex-wrap items-center gap-1">
        {isEmpty ? (
          <span className="mr-1 text-sm text-muted-foreground">{empty}</span>
        ) : (
          children
        )}
        {actions}
      </div>
      {footer}
    </section>
  )
}
