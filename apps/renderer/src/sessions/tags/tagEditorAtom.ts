import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/** The session whose tags are being edited, or null when the editor is closed. */
export const tagEditorAtom = atom<SessionId | null>(null)
