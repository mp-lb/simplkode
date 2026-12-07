import { atom } from "jotai"
import type { UndoStack } from "./UndoStack"

/** This window's undo stack. It lasts until the app restarts. */
export const undoStackAtom = atom<UndoStack>({
  past: [],
  future: [],
  changedAt: 0,
})
