import { atom } from "jotai"

/**
 * Starts a new chat: the chats screen provides it, and the toolbar's button
 * and the new chat shortcut both use it. Null until the screen is up.
 */
export const newChatAtom = atom<{ readonly start: () => void } | null>(null)
