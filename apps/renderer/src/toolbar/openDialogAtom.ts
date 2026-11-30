import { atom } from "jotai"

/** Which of the window's dialogs is open: keyboard shortcuts or settings. */
export const openDialogAtom = atom<"shortcuts" | "settings" | null>(null)
