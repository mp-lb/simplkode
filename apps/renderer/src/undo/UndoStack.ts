import type { UndoEvent } from "./UndoEvent"

/** Events to undo (latest last) and undone events to redo (latest last). */
export type UndoStack = {
  readonly past: readonly UndoEvent[]
  readonly future: readonly UndoEvent[]
}
