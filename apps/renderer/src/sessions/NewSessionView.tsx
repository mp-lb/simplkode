import type { SessionId } from "@mp-lb/simplkode-sessions"
import { DelayedLoading } from "@/components/DelayedLoading"
import { ScrollArea } from "@/components/ui/scroll-area"
import { LoadingState } from "@/components/ui-states/ui-states"
import { cn } from "@/lib/utils"
import { DraftComposer } from "./DraftComposer"
import { useDrafts } from "./drafts/useDrafts"
import { useKickoffs } from "./kickoff/useKickoffs"

/**
 * A new chat, or a draft of one: nothing runs until it's kicked off, and
 * its session starts only once its setup is done. It sits in the middle of
 * the page; once kicked off it moves up, making room for the kick-off below.
 * When the composer and kick-off are taller than the window, the page
 * scrolls. When the agent that created a draft changes it, it reloads.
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
  const agentSavedAt = (draftId && byId?.get(draftId)?.agentSavedAt) ?? null

  return (
    <ScrollArea className="min-h-0 flex-1">
      {/* At least as tall as the page, so the spacers can centre; never
          shorter than its content, so the page scrolls instead. */}
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col gap-4 p-6">
        {/* Above and below, equal space centres it; kicked off, the space above goes. */}
        <div
          aria-hidden
          className={cn(
            "shrink-0 transition-[flex-grow] duration-500 ease-out",
            kickedOff ? "grow-0" : "grow"
          )}
        />
        {/* A saved draft opens once the drafts have loaded. */}
        {draftId && byId === null ? (
          <DelayedLoading>
            <LoadingState label="Loading draft" />
          </DelayedLoading>
        ) : (
          <DraftComposer
            key={agentSavedAt}
            draftId={draftId}
            onDraftCreated={onDraftCreated}
            onStarted={onStarted}
            onCleared={onCleared}
          />
        )}
        <div aria-hidden className="shrink-0 grow" />
      </div>
    </ScrollArea>
  )
}
