import { atom } from "jotai"

/** Which of the window's dialogs is open. */
export const openDialogAtom = atom<
  | "shortcuts"
  | "settings"
  | "repos"
  | "importT3"
  | "updates"
  | "wizard"
  | "debug"
  | null
>(null)
