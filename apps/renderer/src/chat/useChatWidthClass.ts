import { useAtomValue } from "jotai"
import { chatWidthAtom } from "../settings/chatWidthAtom"
import { chatWidths } from "../settings/chatWidths"

/** The class capping a chat column at the width the person picked in settings. */
export function useChatWidthClass() {
  return chatWidths[useAtomValue(chatWidthAtom)].className
}
