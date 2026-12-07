import type { UndoEvent } from "./UndoEvent"
import type { UndoEventType } from "./UndoEventType"

/**
 * How to undo and redo one type of event. Redo does the action again the way
 * the user first did it (same code path, so it records a new event), rather
 * than replaying the old one.
 */
export type UndoHandler<T extends UndoEventType = UndoEventType> = {
  readonly undo: (event: Extract<UndoEvent, { eventType: T }>) => void
  readonly redo: (event: Extract<UndoEvent, { eventType: T }>) => void
}
