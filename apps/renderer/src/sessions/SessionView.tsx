import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { SessionComposer } from "./SessionComposer"
import { useTranscript } from "./data/useTranscript"
import { PendingRequestCard } from "./requests/PendingRequestCard"
import { TimelineRow } from "./timeline/TimelineRow"
import { useRespond } from "./useRespond"

/** A session: its transcript, anything it waits on, and its composer. */
export function SessionView({ id }: { id: SessionId }) {
  const transcript = useTranscript(id)
  const { respond, responding } = useRespond(id)
  const [error, setError] = useState<string | null>(null)
  const request = transcript?.requests[0]

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex min-w-0 items-center gap-2 border-b px-4 py-2">
        <h1 className="truncate text-sm font-medium">
          {transcript?.session.title ?? "Session"}
        </h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-4">
          {transcript?.entries.map((entry) => (
            <TimelineRow key={entry.id} entry={entry} />
          ))}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 p-4 pt-0">
        {request ? (
          <PendingRequestCard
            request={request}
            responding={responding.has(request.id)}
            onRespond={(response) => {
              setError(null)
              void respond(request.id, response).then((result) => {
                if (!result.ok) setError(result.message)
              })
            }}
          />
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {transcript ? (
          <SessionComposer session={transcript.session} onError={setError} />
        ) : null}
      </div>
    </div>
  )
}
