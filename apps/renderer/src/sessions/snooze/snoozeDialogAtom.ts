import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/** The session the snooze dialog (every length, and a note) is open for, or null. */
export const snoozeDialogAtom = atom<SessionId | null>(null)
