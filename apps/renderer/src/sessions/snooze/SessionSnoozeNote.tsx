import type { SessionId } from "@mp-lb/simplkode-sessions"
import { AlarmClock, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"

/**
 * The note the user left when snoozing the chat, as a row under its header:
 * shown while there is one, until the next snooze, archiving or dismissing it.
 */
export function SessionSnoozeNote({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const note = useSessionLabels().get(id)?.snoozeNote ?? ""

  if (note === "") return null

  return (
    <div className="flex items-start gap-2 border-t py-1.5 pr-2 pl-4 text-xs text-muted-foreground">
      <AlarmClock
        className="mt-0.5 size-3.5 shrink-0"
        aria-label="Snooze note"
      />
      <p className="min-w-0 flex-1 py-0.5 whitespace-pre-wrap">{note}</p>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Dismiss snooze note"
        title="Dismiss"
        onClick={() => {
          if (connection)
            void callSessions(connection.app.setSnoozeNote({ id, note: "" }))
        }}
      >
        <X />
      </Button>
    </div>
  )
}
