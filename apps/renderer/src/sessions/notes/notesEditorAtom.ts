import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

import { notesShownAtom } from "./notesShownAtom"

const editing = atom<SessionId | null>(null)

/** The edit shortcut also reveals the editor when notes are hidden. */
export const notesEditorAtom = atom(
  (get) => get(editing),
  (_get, set, id: SessionId | null) => {
    if (id) set(notesShownAtom, true)
    set(editing, id)
  }
)
