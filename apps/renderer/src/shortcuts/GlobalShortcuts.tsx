import { useSetAtom } from "jotai"
import { useEffect, useLayoutEffect, useRef } from "react"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { focusChat } from "./focusChat"
import { focusSidebar } from "./focusSidebar"
import { newChatAtom } from "./newChatAtom"
import { useShortcut } from "./useShortcut"
import { useTypeToCompose } from "./useTypeToCompose"

/** The shortcuts that work anywhere in the window, and typing that goes to the message box. */
export function GlobalShortcuts({ onNewChat }: { onNewChat: () => void }) {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const setNewChat = useSetAtom(newChatAtom)

  // One stable action for the toolbar, running the latest onNewChat.
  const latest = useRef(onNewChat)
  useLayoutEffect(() => {
    latest.current = onNewChat
  })

  useEffect(() => {
    setNewChat({
      start: () => {
        latest.current()
        // A new chat's message box takes the cursor as it appears; this
        // covers a new chat that's already open.
        focusChat()
      },
    })

    return () => setNewChat(null)
  }, [setNewChat])

  useShortcut("focusSidebar", focusSidebar)
  useShortcut("focusChat", focusChat)
  useShortcut("newChat", () => {
    latest.current()
    focusChat()
  })

  useShortcut("showShortcuts", () => setOpenDialog("shortcuts"))
  useShortcut("openSettings", () => setOpenDialog("settings"))
  useTypeToCompose()

  return null
}
