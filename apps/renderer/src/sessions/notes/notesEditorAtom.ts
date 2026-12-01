import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/** The session whose notes are being edited in its header, if any. */
export const notesEditorAtom = atom<SessionId | null>(null)
