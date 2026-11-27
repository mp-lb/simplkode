import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { DraftComposer } from "./DraftComposer"

/** A draft: nothing exists until the first prompt starts the session. */
export function NewSessionView({
  onStarted,
}: {
  onStarted: (id: SessionId) => void
}) {
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-lg font-medium">New session</h1>
      <DraftComposer onStarted={onStarted} onError={setError} />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
