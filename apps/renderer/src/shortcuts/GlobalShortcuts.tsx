import { useSetAtom } from "jotai"
import { useEffect, useLayoutEffect, useRef } from "react"
import { sidebarHiddenAtom } from "../layout/sidebarHiddenAtom"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { redoAtom } from "../undo/redoAtom"
import { undoAtom } from "../undo/undoAtom"
import { focusChat } from "./focusChat"
import { newChatAtom } from "./newChatAtom"
import { useShortcut } from "./useShortcut"
import { useTypeToCompose } from "./useTypeToCompose"

/** The shortcuts that work anywhere in the window, and typing that goes to the message box. */
export function GlobalShortcuts({ onNewChat }: { onNewChat: () => void }) {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const setNewChat = useSetAtom(newChatAtom)
  const setSidebarHidden = useSetAtom(sidebarHiddenAtom)
  const undo = useSetAtom(undoAtom)
  const redo = useSetAtom(redoAtom)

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

  useShortcut("newChat", () => {
    latest.current()
    focusChat()
  })

  useShortcut("commandPalette", () => setOpenDialog("commands"))
  useShortcut("showShortcuts", () => setOpenDialog("shortcuts"))
  useShortcut("openRepos", () => setOpenDialog("repos"))
  useShortcut("openIntegrations", () => setOpenDialog("integrations"))
  useShortcut("openSettings", () => setOpenDialog("settings"))
  useShortcut("undo", () => undo())
  useShortcut("redo", () => redo())
  useShortcut("toggleSidebar", () => setSidebarHidden((hidden) => !hidden))
  useTypeToCompose()

  return null
}
