import type { SessionId } from "@mp-lb/simplcode-sessions"
import { atom } from "jotai"

/**
 * Opens a chat: the chats screen provides it (`useProvideOpenChat`), and the
 * command palette uses it. Null until the screen is up.
 */
export const openChatAtom = atom<{
  readonly open: (id: SessionId) => void
} | null>(null)
