import type { SessionId } from "@mp-lb/simplcode-sessions"
import { cn } from "@/lib/utils"
import { DraftComposer } from "./DraftComposer"
import { useDrafts } from "./drafts/useDrafts"
import { useKickoffs } from "./kickoff/useKickoffs"

/**
 * A new chat, or a draft of one: nothing runs until it's kicked off, and
 * its session starts only once its setup is done. It sits in the middle of
 * the page; once kicked off it moves up, making room for the kick-off below.
 */
export function NewSessionView({
  draftId,
  onDraftCreated,
  onStarted,
  onCleared,
}: {
  draftId: string | null
  onDraftCreated: (id: string) => void
  onStarted: (id: SessionId) => void
  onCleared: () => void
}) {
  const { byId } = useDrafts()
  const { jobs } = useKickoffs()
  const kickedOff = draftId !== null && jobs.has(draftId)

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-4 overflow-y-auto p-6">
      {/* Above and below, equal space centres it; kicked off, the space above goes. */}
      <div
        aria-hidden
        className={cn(
          "shrink-0 transition-[flex-grow] duration-500 ease-out",
          kickedOff ? "grow-0" : "grow"
        )}
      />
      {/* A saved draft opens once the drafts have loaded; the composer has
          the heading. */}
      {draftId && byId === null ? (
        <h1 className="text-lg font-medium">New session</h1>
      ) : (
        <DraftComposer
          draftId={draftId}
          onDraftCreated={onDraftCreated}
          onStarted={onStarted}
          onCleared={onCleared}
        />
      )}
      <div aria-hidden className="shrink-0 grow" />
    </div>
  )
}
