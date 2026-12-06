import type { ReactNode } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "cn"
import { JumpToLatestButton } from "./scroll/JumpToLatestButton"
import { type LatestMessage, useJumpOnSend } from "./scroll/useJumpOnSend"
import { useScrollFollow } from "./scroll/useScrollFollow"
import { useChatWidthClass } from "./useChatWidthClass"

/**
 * A chat's scrolling message column, shared by agents' and quick chats'
 * feeds: as wide as the chat width setting allows, following the newest
 * message until the person scrolls up, and where they left it when they
 * come back. Mount one per chat (keyed by its id), so each starts from its
 * own remembered place.
 */
export function ChatTranscript({
  scrollId,
  latest,
  onDropFiles,
  children,
}: {
  /** The chat's id, which its scroll place is remembered by. */
  scrollId: string
  /** Its newest message, so sending one jumps to it. */
  latest: LatestMessage | undefined
  /** Takes files dropped on the feed, for chats that can attach them. */
  onDropFiles?: (files: File[]) => void
  children: ReactNode
}) {
  const { contentRef, following, jumpToLatest } = useScrollFollow(scrollId)
  useJumpOnSend(latest, jumpToLatest)
  const maxWidth = useChatWidthClass()

  return (
    <div
      className="relative min-h-0 flex-1"
      onDragOver={(event) => {
        if (onDropFiles && event.dataTransfer.types.includes("Files"))
          event.preventDefault()
      }}
      onDrop={(event) => {
        if (!onDropFiles || event.dataTransfer.files.length === 0) return
        event.preventDefault()
        onDropFiles([...event.dataTransfer.files])
      }}
    >
      <ScrollArea className="h-full">
        <div
          ref={contentRef}
          className={cn("mx-auto flex w-full flex-col gap-3 p-4", maxWidth)}
        >
          {children}
        </div>
      </ScrollArea>
      {following ? null : <JumpToLatestButton onClick={jumpToLatest} />}
    </div>
  )
}
