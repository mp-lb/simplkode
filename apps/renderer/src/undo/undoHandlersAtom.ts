import { atom } from "jotai"
import type { UndoEventType } from "./UndoEventType"
import type { UndoHandler } from "./UndoHandler"

/** The handler for each event type, while whatever owns it is mounted (see useUndoHandler). */
export const undoHandlersAtom = atom<ReadonlyMap<UndoEventType, UndoHandler>>(
  new Map()
)
