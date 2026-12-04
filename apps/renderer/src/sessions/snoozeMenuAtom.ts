import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/**
 * The session whose header snooze menu is open, or null when it's closed.
 * The snooze shortcut opens it for the selected chat.
 */
export const snoozeMenuAtom = atom<SessionId | null>(null)
