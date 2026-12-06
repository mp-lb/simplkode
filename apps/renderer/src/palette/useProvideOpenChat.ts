import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useSetAtom } from "jotai"
import { useEffect, useLayoutEffect, useRef } from "react"
import { openChatAtom } from "./openChatAtom"

/** Offers the palette stable ways to open a chat or a draft, running the latest ones given. */
export function useProvideOpenChat(
  openChat: (id: SessionId) => void,
  openDraft: (id: string) => void
) {
  const setOpenChat = useSetAtom(openChatAtom)
  const latest = useRef({ openChat, openDraft })
  useLayoutEffect(() => {
    latest.current = { openChat, openDraft }
  })

  useEffect(() => {
    setOpenChat({
      openChat: (id) => latest.current.openChat(id),
      openDraft: (id) => latest.current.openDraft(id),
    })

    return () => setOpenChat(null)
  }, [setOpenChat])
}
