import { atom } from "jotai"
import { redoingAtom } from "./redoingAtom"
import type { UndoEvent } from "./UndoEvent"
import { undoStackAtom } from "./undoStackAtom"

const limit = 100

// Omitted from each kind of event separately, so they stay distinct.
type NewUndoEvent = UndoEvent extends infer Event
  ? Event extends UndoEvent
    ? Omit<Event, "id" | "timestamp">
    : never
  : never

/**
 * Records an undoable action the user just did. A new action clears the redo
 * stack, unless it's a redo doing the action again.
 */
export const recordUndoAtom = atom(null, (get, set, event: NewUndoEvent) => {
  const { past, future } = get(undoStackAtom)

  const recorded = {
    ...event,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  }

  set(undoStackAtom, {
    past: [...past, recorded].slice(-limit),
    future: get(redoingAtom) ? future : [],
    changedAt: Date.now(),
  })
})
