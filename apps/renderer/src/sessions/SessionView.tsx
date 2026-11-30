import { ScrollArea } from "@/components/ui/scroll-area"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { cn } from "cn"
import { useAtomValue } from "jotai"
import { type ReactNode, useState } from "react"
import { chatWidthAtom } from "../settings/chatWidthAtom"
import { chatWidths } from "../settings/chatWidths"
import { SessionActions } from "./SessionActions"
import { SessionComposer } from "./SessionComposer"
import { SessionTags } from "./tags/SessionTags"
import { useTranscript } from "./data/useTranscript"
import { PendingRequestCard } from "./requests/PendingRequestCard"
import { NativeSubagentBar } from "./subagents/NativeSubagentBar"
import { TimelineRow } from "./timeline/TimelineRow"
import { useRespond } from "./useRespond"
import { useStickToBottom } from "./useStickToBottom"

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
  const { respond, responding } = useRespond(id)
  const [error, setError] = useState<string | null>(null)
  const request = transcript?.requests[0]
  const stickToBottom = useStickToBottom()
  const maxWidth = chatWidths[useAtomValue(chatWidthAtom)].className

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <header className="flex h-10 min-w-0 shrink-0 items-center gap-2 border-b px-4">
        {headerStart}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h1 className="min-w-0 truncate text-sm font-medium">
            {transcript?.session.title ?? "Session"}
          </h1>
          {transcript?.session.parentId === null ? (
            <SessionTags id={id} />
          ) : null}
        </div>
        {/* Labels are for top-level sessions, not subagents. */}
        {transcript?.session.parentId === null ? (
          <SessionActions id={id} />
        ) : null}
        {headerEnd}
      </header>
      {/* It starts at the bottom and stays there as entries arrive. */}
      <ScrollArea className="min-h-0 flex-1">
        <div
          ref={stickToBottom}
          className={cn("mx-auto flex w-full flex-col gap-3 p-4", maxWidth)}
        >
          {transcript?.entries.map((entry) => (
            <TimelineRow
              key={entry.id}
              entry={entry}
              openSessionId={openSessionId}
              onOpenSession={onOpenSession}
            />
          ))}
        </div>
      </ScrollArea>
      <div
        className={cn("mx-auto flex w-full flex-col gap-2 p-4 pt-0", maxWidth)}
      >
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
        {transcript === null ? null : transcript.session.takesMessages ? (
          <SessionComposer session={transcript.session} onError={setError} />
        ) : (
          <NativeSubagentBar session={transcript.session} onError={setError} />
        )}
      </div>
    </div>
  )
}
