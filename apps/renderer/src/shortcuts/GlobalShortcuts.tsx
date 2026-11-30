import { useSetAtom } from "jotai"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { focusChat } from "./focusChat"
import { focusSidebar } from "./focusSidebar"
import { useShortcut } from "./useShortcut"
import { useTypeToCompose } from "./useTypeToCompose"

/** The shortcuts that work anywhere in the window, and typing that goes to the message box. */
export function GlobalShortcuts({ onNewChat }: { onNewChat: () => void }) {
  const setOpenDialog = useSetAtom(openDialogAtom)

  useShortcut("focusSidebar", focusSidebar)
  useShortcut("focusChat", focusChat)
  useShortcut("newChat", () => {
    onNewChat()
    // A new chat's message box takes the cursor as it appears; this covers
    // a new chat that's already open.
    focusChat()
  })

  useShortcut("showShortcuts", () => setOpenDialog("shortcuts"))
  useShortcut("openSettings", () => setOpenDialog("settings"))
  useTypeToCompose()

  return null
}
