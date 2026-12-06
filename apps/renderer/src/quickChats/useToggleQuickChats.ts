import { useSetAtom } from "jotai"
import { appScreenAtom } from "../appScreen/appScreenAtom"
import { focusChat } from "../shortcuts/focusChat"

/** Switches between quick chats and agents, putting the cursor in the message box shown. */
export function useToggleQuickChats() {
  const setScreen = useSetAtom(appScreenAtom)

  return () => {
    setScreen((screen) => (screen === "quickChats" ? "agents" : "quickChats"))
    requestAnimationFrame(focusChat)
  }
}
