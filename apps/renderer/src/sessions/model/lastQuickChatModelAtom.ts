import type { ModelChoice } from "@mp-lb/simplcode-sessions"
import { atomWithStorage } from "jotai/utils"

/** The default model for new quick chats, as `lastModelAtom` is for agents. */
export const lastQuickChatModelAtom = atomWithStorage<ModelChoice | null>(
  "simplcode:last-quick-chat-model",
  null,
  undefined,
  { getOnInit: true }
)
