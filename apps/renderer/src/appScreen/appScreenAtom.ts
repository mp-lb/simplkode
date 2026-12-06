import { atomWithStorage } from "jotai/utils"

/**
 * Which screen the window shows: agents' sessions or quick chats. Both stay
 * mounted, so switching keeps each one's place.
 */
export const appScreenAtom = atomWithStorage<"agents" | "quickChats">(
  "simplcode:app-screen",
  "agents",
  undefined,
  { getOnInit: true }
)
