import type { SessionId } from "@mp-lb/simplcode-sessions"
import { cn } from "cn"
import { useAtomValue } from "jotai"
import { type ReactNode, useRef, useState } from "react"
import { chatWidthAtom } from "../settings/chatWidthAtom"
import { chatWidths } from "../settings/chatWidths"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { SessionQueue } from "./composer/SessionQueue"
import { useComposerBridge } from "./composer/useComposerBridge"
import { SessionNotes } from "./notes/SessionNotes"
import { SessionCleanupCard } from "./cleanup/SessionCleanupCard"
import { SessionActions } from "./SessionActions"
import { SessionOverflowMenu } from "./SessionOverflowMenu"
import { useMarkRead } from "./useMarkRead"
import { SessionComposer } from "./SessionComposer"
import { SessionTranscript } from "./SessionTranscript"
import { SessionLabels } from "./SessionLabels"
import { SessionHeading } from "./title/SessionHeading"
import { useTranscript } from "./data/useTranscript"
import { PendingRequestCard } from "./requests/PendingRequestCard"
import { NativeSubagentBar } from "./subagents/NativeSubagentBar"
import { useRespond } from "./useRespond"
import { SessionZapper } from "./zapper/SessionZapper"

type SessionViewProps = {
  id: SessionId
  /** The subagent session open beside this one, if any. */
  openSessionId?: SessionId | null
  onOpenSession: (id: SessionId) => void
  /** Controls before and after the title, such as back and close. */
  headerStart?: ReactNode
  headerEnd?: ReactNode
}

/**
 * A session: its transcript, anything it waits on, and its composer. A
 * harness's own subagent takes no messages, so it gets a note instead.
 */
export function SessionView({
  id,
  openSessionId = null,
  onOpenSession,
  headerStart,
  headerEnd,
}: SessionViewProps) {
  const transcript = useTranscript(id)
  useMarkRead(id, transcript?.session.lastReplyAt ?? null)
  const { respond, responding } = useRespond(id)
  const [error, setError] = useState<string | null>(null)
  const request = transcript?.requests[0]
  const maxWidth = chatWidths[useAtomValue(chatWidthAtom)].className
  // The feed changes the composer's draft only through this.
  const composerRef = useRef<ComposerHandle | null>(null)
  const composer = useComposerBridge(composerRef)

  const history = (transcript?.entries ?? []).flatMap((entry) =>
    entry.type === "user" && entry.text !== "" ? [entry.text] : []
  )

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Two rows when the session has notes: the title row, then them. */}
      <header className="shrink-0 border-b">
        <div className="flex h-10 min-w-0 items-center gap-2 px-4">
          {headerStart}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SessionHeading
              id={id}
              title={transcript?.session.title ?? "Session"}
              renamable={transcript?.session.parentId === null}
            />
            {/* On a phone the title needs the room; the list shows labels. */}
            {transcript?.session.parentId === null ? (
              <div className="hidden min-w-0 sm:contents">
                <SessionLabels id={id} />
              </div>
            ) : null}
          </div>
          {/* Labels are for top-level sessions, not subagents. */}
          {transcript?.session.parentId === null ? (
            <>
              <SessionZapper id={id} />
              <SessionActions id={id} />
            </>
          ) : null}
          <SessionOverflowMenu id={id} />
          {headerEnd}
        </div>
        {transcript?.session.parentId === null ? (
          <SessionNotes id={id} />
        ) : null}
      </header>
      <SessionTranscript
        key={id}
        id={id}
        transcript={transcript}
        composer={composer}
        maxWidth={maxWidth}
        openSessionId={openSessionId}
        onOpenSession={onOpenSession}
      />
      <div
        className={cn("mx-auto flex w-full flex-col gap-2 p-4 pt-0", maxWidth)}
      >
        {transcript?.session.parentId === null ? (
          <SessionCleanupCard id={id} />
        ) : null}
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
          <SessionQueue
            id={id}
            queue={transcript.queue}
            composer={composer}
            onError={setError}
          />
        ) : null}
        {transcript === null ? null : transcript.session.takesMessages ? (
          <SessionComposer
            ref={composerRef}
            session={transcript.session}
            history={history}
            onError={setError}
            autoFocus={!request}
          />
        ) : (
          <NativeSubagentBar session={transcript.session} onError={setError} />
        )}
      </div>
    </div>
  )
}
