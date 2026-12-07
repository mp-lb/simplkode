import type { Session } from "@mp-lb/simplkode-sessions"
import { Bot, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useProviders } from "../data/useProviders"
import { useSessionCall } from "../useSessionCall"

/**
 * What stands in place of the composer for a harness's own subagent: it
 * takes no messages, since only its provider drives it. It can be stopped.
 */
export function NativeSubagentBar({
  session,
  onError,
}: {
  session: Session
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const call = useSessionCall(onError)

  const provider =
    providers?.find(({ id }) => id === session.model.provider)?.name ??
    "its provider"

  return (
    <div className="flex min-h-12 items-center gap-2 border bg-muted/40 py-1 pr-1 pl-3 text-sm">
      <Bot aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <p className="min-w-0 flex-1 text-muted-foreground">
        This subagent is run by {provider} and can't take messages.
      </p>
      {session.status !== "idle" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!connection}
          onClick={() => {
            if (connection)
              void call(connection.client.stop({ id: session.id }))
          }}
        >
          <Square />
          Stop
        </Button>
      ) : null}
    </div>
  )
}
