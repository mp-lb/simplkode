import type { Lock } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { ChevronDown, ChevronUp, X } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { LockClaimRow } from "./LockClaimRow"
import { moveInList } from "./moveInList"

/**
 * A lock's queue, next first, to put in order like an up-next list: drag a
 * chat, or move it with its arrows, or take it out of the queue.
 */
export function LockQueue({
  lock,
  now,
  titleOf,
  openChat,
  onReorder,
  onRemove,
}: {
  lock: Lock
  now: number
  titleOf: (id: SessionId) => string
  openChat: ((id: SessionId) => void) | null
  onReorder: (order: ReadonlyArray<SessionId>) => void
  onRemove: (id: SessionId) => void
}) {
  const [dragged, setDragged] = useState<number | null>(null)
  const ids = lock.queue.map((claim) => claim.sessionId)

  const move = (from: number, to: number) =>
    onReorder(moveInList(ids, from, to))

  if (lock.queue.length === 0)
    return <p className="text-muted-foreground">Nobody is waiting.</p>

  return (
    <ol className="flex flex-col divide-y border">
      {lock.queue.map((claim, index) => (
        <li
          key={claim.sessionId}
          draggable
          onDragStart={() => setDragged(index)}
          onDragEnd={() => setDragged(null)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (dragged !== null) move(dragged, index)
            setDragged(null)
          }}
          className={cn(
            "flex cursor-grab items-center gap-2 px-2 py-1.5",
            dragged === index && "opacity-50"
          )}
        >
          <span className="w-4 shrink-0 text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <LockClaimRow
              claim={claim}
              title={titleOf(claim.sessionId)}
              now={now}
              onOpen={openChat ? () => openChat(claim.sessionId) : null}
            >
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Move up"
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ChevronUp />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Move down"
                disabled={index === lock.queue.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ChevronDown />
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Take out of the queue"
                onClick={() => onRemove(claim.sessionId)}
              >
                <X />
              </Button>
            </LockClaimRow>
          </div>
        </li>
      ))}
    </ol>
  )
}
