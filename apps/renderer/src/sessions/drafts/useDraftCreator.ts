import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtomValue } from "jotai"
import { openChatAtom } from "../../palette/openChatAtom"
import { useSessionList } from "../data/useSessionList"

/** Follow renames and only offer navigation while the creating chat exists. */
export function useDraftCreator(id: SessionId | undefined) {
  const sessions = useSessionList()
  const navigation = useAtomValue(openChatAtom)
  const chat = id && sessions.find((session) => session.id === id)
  return {
    title: chat ? chat.title || "Untitled chat" : "an agent",
    open: chat && navigation ? () => navigation.openChat(chat.id) : undefined,
  }
}
