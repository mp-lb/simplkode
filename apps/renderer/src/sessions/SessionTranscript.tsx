import { ScrollArea } from "@/components/ui/scroll-area"
import type { Entry, SessionId } from "@mp-lb/simplcode-sessions"
import { cn } from "cn"
import { JumpToLatestButton } from "./scroll/JumpToLatestButton"
import { useJumpOnSend } from "./scroll/useJumpOnSend"
import { useScrollFollow } from "./scroll/useScrollFollow"
import { TimelineRow } from "./timeline/TimelineRow"

type SessionTranscriptProps = {
  id: SessionId
  /** Null until the transcript's snapshot arrives. */
  entries: readonly Entry[] | undefined
  /** The chat width's class. */
  maxWidth: string
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}

/**
 * A session's entries. It follows the newest one until the person scrolls
 * up, and a chat they come back to is where they left it. Mount one per
 * chat (keyed by id), so each starts from its own remembered place.
 */
export function SessionTranscript({
  id,
  entries,
  maxWidth,
  openSessionId,
  onOpenSession,
}: SessionTranscriptProps) {
  const { contentRef, following, jumpToLatest } = useScrollFollow(id)
  useJumpOnSend(entries, jumpToLatest)

  return (
    <div className="relative min-h-0 flex-1">
      <ScrollArea className="h-full">
        <div
          ref={contentRef}
          className={cn("mx-auto flex w-full flex-col gap-3 p-4", maxWidth)}
        >
          {entries?.map((entry) => (
            <TimelineRow
              key={entry.id}
              entry={entry}
              openSessionId={openSessionId}
              onOpenSession={onOpenSession}
            />
          ))}
        </div>
      </ScrollArea>
      {following ? null : <JumpToLatestButton onClick={jumpToLatest} />}
    </div>
  )
}
