import { atom } from "jotai"

/** Which of the window's dialogs is open. */
export const openDialogAtom = atom<
  | "commands"
  | "shortcuts"
  | "settings"
  | "repos"
  | "integrations"
  | "importT3"
  | "importClaude"
  | "updates"
  | "debug"
  | null
>(null)
