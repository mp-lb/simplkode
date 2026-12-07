import { atom } from "jotai"

/**
 * Set when the user asks for a new quick chat (mod+shift+n); the new chat
 * composer turns into one and clears it.
 */
export const quickChatRequestedAtom = atom(false)
