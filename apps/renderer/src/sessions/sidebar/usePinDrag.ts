import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { type DragEvent, useState } from "react"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { pinPositionBetween } from "./pinPositionBetween"

/** Where a dragged pinned chat would land: above or below `id`. */
export type PinDrop = {
  readonly id: SessionId
  readonly edge: "above" | "below"
}

/**
 * Drag and drop for the pinned chats as shown (`pinned`, filtered or not):
 * the props for each row, and where the dragged one would land. Dropping
 * gives it a position between its new neighbours (`movePin`).
 */
export function usePinDrag(
  pinned: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>
) {
  const connection = useSessionsConnection()
  const [dragging, setDragging] = useState<SessionId | null>(null)
  const [drop, setDrop] = useState<PinDrop | null>(null)

  const end = () => {
    setDragging(null)
    setDrop(null)
  }

  const move = (id: SessionId, target: PinDrop) => {
    const rest = pinned.filter((session) => session.id !== id)
    const index = rest.findIndex((session) => session.id === target.id)
    if (index === -1 || !connection) return
    const at = target.edge === "above" ? index : index + 1

    const position = (session: Session | undefined) =>
      session ? (labels.get(session.id)?.pinPosition ?? null) : null

    void callSessions(
      connection.app.movePin({
        id,
        position: pinPositionBetween(
          position(rest[at - 1]),
          position(rest[at])
        ),
      })
    )
  }

  const rowProps = (id: SessionId) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      event.dataTransfer.effectAllowed = "move"
      setDragging(id)
    },
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragging === null) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "move"
      const box = event.currentTarget.getBoundingClientRect()
      const edge = event.clientY < box.top + box.height / 2 ? "above" : "below"
      if (drop?.id !== id || drop.edge !== edge) setDrop({ id, edge })
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      if (dragging !== null && drop !== null && dragging !== drop.id)
        move(dragging, drop)
      end()
    },
    onDragEnd: end,
  })

  return { rowProps, drop, dragging }
}
