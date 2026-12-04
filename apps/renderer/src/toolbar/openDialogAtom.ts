import { atom } from "jotai"

/** Which of the window's dialogs is open. */
export const openDialogAtom = atom<
  | "shortcuts"
  | "settings"
  | "repos"
  | "integrations"
  | "importT3"
  | "updates"
  | "wizard"
  | "debug"
  | null
>(null)
