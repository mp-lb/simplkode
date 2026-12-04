const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
})

/** Formats an ISO timestamp for display alongside its raw UTC value. */
export function formatInfoTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—"

  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso

  return `${dateTimeFormat.format(parsed)} (${iso})`
}
