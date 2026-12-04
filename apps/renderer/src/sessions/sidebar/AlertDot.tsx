/**
 * Marks a row that came back by itself (a snooze ended, a schedule came
 * due) and hasn't been seen yet: louder than unread.
 */
export function AlertDot({ label }: { label: string }) {
  return (
    <span
      aria-label={label}
      className="size-2 shrink-0 rounded-full bg-warning ring-2 ring-warning/30"
    />
  )
}
