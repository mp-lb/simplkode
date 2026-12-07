import { atomWithStorage } from "jotai/utils"
import type { ChatWidth } from "./chatWidths"

/** The chat column's maximum width. */
export const chatWidthAtom = atomWithStorage<ChatWidth>(
  "simplkode:chat-width",
  "narrow",
  undefined,
  { getOnInit: true }
)
