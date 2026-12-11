import type { SessionId, Transcript } from "@mp-lb/simplkode-sessions"
import { ChatTranscript } from "../chat/ChatTranscript"
import type { ComposerHandle } from "./composer/ComposerHandle"
import type { EarlierPages } from "./feed/t3like/EarlierPages"
import type { FeedWindow } from "./feed/t3like/FeedWindow"
import { SessionFeed } from "./feed/SessionFeed"

type SessionTranscriptProps = {
  id: SessionId
  transcript: Transcript
  feedWindow: FeedWindow
  earlier: EarlierPages
  /** The session's composer, for the feed. */
  composer: ComposerHandle
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}

/**
 * A session's entries, in the shared chat transcript. Mount one per chat
 * (keyed by id), so each starts from its own remembered place.
 */
export function SessionTranscript({
  id,
  composer,
  ...feed
}: SessionTranscriptProps) {
  const last = feed.transcript.entries.at(-1)

  return (
    <ChatTranscript
      scrollId={id}
      latest={
        last ? { id: last.id, fromUser: last.type === "user" } : undefined
      }
      // Files dropped on the feed go to the composer, as in T3 Code.
      onDropFiles={(files) => {
        composer.addFiles(files)
        composer.focus()
      }}
    >
      <SessionFeed {...feed} composer={composer} />
    </ChatTranscript>
  )
}
