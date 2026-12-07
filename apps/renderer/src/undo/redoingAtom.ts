import { atom } from "jotai"

/** True while redoAtom runs a redo, so the event it records keeps the rest of the redo stack. */
export const redoingAtom = atom(false)
