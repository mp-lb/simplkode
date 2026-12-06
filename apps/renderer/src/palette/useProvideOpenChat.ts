import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useSetAtom } from "jotai"
import { useEffect, useLayoutEffect, useRef } from "react"
import { openChatAtom } from "./openChatAtom"

/** Offers the palette one stable way to open a chat, running the latest `open`. */
export function useProvideOpenChat(open: (id: SessionId) => void) {
  const setOpenChat = useSetAtom(openChatAtom)
  const latest = useRef(open)
  useLayoutEffect(() => {
    latest.current = open
  })

  useEffect(() => {
    setOpenChat({ open: (id) => latest.current(id) })
    return () => setOpenChat(null)
  }, [setOpenChat])
}
