import type { QuickChatModelChoice } from "@mp-lb/simplcode-app"
import { atomWithStorage } from "jotai/utils"

/** The model the last quick chat question asked, which a new quick chat starts with. */
export const lastQuickChatModelAtom = atomWithStorage<QuickChatModelChoice | null>(
  "simplcode:last-quick-chat-model",
  null,
  undefined,
  { getOnInit: true }
)
