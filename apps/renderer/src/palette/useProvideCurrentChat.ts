import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { useEffect } from "react"
import { currentChatAtom } from "./currentChatAtom"

/** Tells the palette which chat is open, while the screen is up. */
export function useProvideCurrentChat(sessionId: SessionId | null) {
  const setCurrentChat = useSetAtom(currentChatAtom)

  useEffect(() => {
    setCurrentChat(sessionId)
    return () => setCurrentChat(null)
  }, [sessionId, setCurrentChat])
}
