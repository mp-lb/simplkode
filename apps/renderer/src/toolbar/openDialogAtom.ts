import { atom } from "jotai"

/** Which of the window's dialogs is open: keyboard shortcuts, settings or the T3 Code import. */
export const openDialogAtom = atom<
  "shortcuts" | "settings" | "importT3" | null
>(null)
