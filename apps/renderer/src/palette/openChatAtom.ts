import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

/**
 * Opens a chat or a draft: the chats screen provides it
 * (`useProvideOpenChat`), and the command palette uses it. Null until the
 * screen is up.
 */
export const openChatAtom = atom<{
  readonly openChat: (id: SessionId) => void
  readonly openDraft: (id: string) => void
} | null>(null)
