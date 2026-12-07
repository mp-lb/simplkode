import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/**
 * The chat open on the chats screen, or null: the screen provides it
 * (`useProvideCurrentChat`), so the palette can offer commands for it.
 */
export const currentChatAtom = atom<SessionId | null>(null)
