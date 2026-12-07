import { atom } from "jotai"
import { undoHandlersAtom } from "./undoHandlersAtom"
import { undoStackAtom } from "./undoStackAtom"

/** Undoes the latest action, moving it to the redo stack. Nothing happens while its handler isn't mounted. */
export const undoAtom = atom(null, (get, set) => {
  const { past, future } = get(undoStackAtom)
  const event = past.at(-1)
  const handler = event && get(undoHandlersAtom).get(event.eventType)
  if (!event || !handler) return

  set(undoStackAtom, {
    past: past.slice(0, -1),
    future: [...future, event],
    changedAt: Date.now(),
  })

  handler.undo(event)
})
