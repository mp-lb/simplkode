import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { DraftComposer } from "./DraftComposer"
import { useDrafts } from "./drafts/useDrafts"

/**
 * A new chat, or a draft of one: nothing runs until the first prompt starts
 * the session.
 */
export function NewSessionView({
  draftId,
  onDraftCreated,
  onStarted,
}: {
  draftId: string | null
  onDraftCreated: (id: string) => void
  onStarted: (id: SessionId) => void
}) {
  const [error, setError] = useState<string | null>(null)
  const { byId } = useDrafts()

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
      {/* A draft is a new session being written, so it keeps this heading. */}
      <h1 className="text-lg font-medium">New session</h1>
      {/* A saved draft opens once the drafts have loaded. */}
      {draftId && byId === null ? null : (
        <DraftComposer
          draftId={draftId}
          onDraftCreated={onDraftCreated}
          onStarted={onStarted}
          onError={setError}
        />
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
