import type { OrganizerError } from "@mp-lb/simplkode-app"
import { TriangleAlert } from "lucide-react"

/**
 * Says the organizer has given up, so the label, tags and repos are the
 * user's to fill in: a warning banner when its context overflowed, a quiet
 * note otherwise.
 */
export function OrganizerNotice({
  reason,
}: {
  reason: OrganizerError["reason"]
}) {
  if (reason === "too_large")
    return (
      <p
        role="alert"
        className="flex items-center gap-2 border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
      >
        <TriangleAlert className="size-4 shrink-0" />
        There's too much context to prepare this chat automatically. Pick a
        label, repos and tags to start it.
      </p>
    )

  return (
    <p className="text-xs text-muted-foreground">
      Sorry, we couldn't prepare this chat automatically. Pick a label, repos
      and tags to start it.
    </p>
  )
}
