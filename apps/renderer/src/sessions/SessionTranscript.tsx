import { ScrollArea } from "@/components/ui/scroll-area"
import type { SessionId, Transcript } from "@mp-lb/simplcode-sessions"
import { cn } from "cn"
import { useAtomValue } from "jotai"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { SessionFeed } from "./feed/SessionFeed"
import { JumpToLatestButton } from "./scroll/JumpToLatestButton"
import { ScrollDebugOverlay } from "./scroll/ScrollDebugOverlay"
import { scrollDebugAtom } from "./scroll/scrollDebugAtom"
import { useJumpOnSend } from "./scroll/useJumpOnSend"
import { useScrollFollow } from "./scroll/useScrollFollow"

type SessionTranscriptProps = {
  id: SessionId
  /** Null until the transcript's snapshot arrives. */
  transcript: Transcript | null
  /** The session's composer, for the feed. */
  composer: ComposerHandle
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
  transcript,
  composer,
  maxWidth,
  openSessionId,
  onOpenSession,
}: SessionTranscriptProps) {
  const { contentRef, following, changes, jumpToLatest } = useScrollFollow(id)
  const scrollDebug = useAtomValue(scrollDebugAtom)
  useJumpOnSend(transcript?.entries, jumpToLatest)

  return (
    <div
      className="relative min-h-0 flex-1"
      // Files dropped on the feed go to the composer, as in T3 Code.
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault()
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length === 0) return
        event.preventDefault()
        composer.addFiles([...event.dataTransfer.files])
        composer.focus()
      }}
    >
      <ScrollArea className="h-full">
        <div
          ref={contentRef}
          className={cn("mx-auto flex w-full flex-col gap-3 p-4", maxWidth)}
        >
          {transcript ? (
            <SessionFeed
              transcript={transcript}
              composer={composer}
              openSessionId={openSessionId}
              onOpenSession={onOpenSession}
            />
          ) : null}
        </div>
      </ScrollArea>
      {following ? null : <JumpToLatestButton onClick={jumpToLatest} />}
      {scrollDebug ? (
        <ScrollDebugOverlay following={following} changes={changes} />
      ) : null}
    </div>
  )
}
