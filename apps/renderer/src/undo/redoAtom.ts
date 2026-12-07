import { atom } from "jotai"
import { redoingAtom } from "./redoingAtom"
import { undoHandlersAtom } from "./undoHandlersAtom"
import { undoStackAtom } from "./undoStackAtom"

/**
 * Redoes the latest undone action by doing it again the way the user did,
 * which records it again. Nothing happens while its handler isn't mounted.
 */
export const redoAtom = atom(null, (get, set) => {
  const { past, future } = get(undoStackAtom)
  const event = future.at(-1)
  const handler = event && get(undoHandlersAtom).get(event.eventType)
  if (!event || !handler) return

  set(undoStackAtom, {
    past,
    future: future.slice(0, -1),
    changedAt: Date.now(),
  })

  set(redoingAtom, true)

  try {
    handler.redo(event)
  } finally {
    set(redoingAtom, false)
  }
})
