/** How long ago a time was, briefly: "just now", "5 min ago", "3 h ago". */
export function formatAgo(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000)

  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`

  return `${Math.floor(minutes / 60)} h ago`
}
