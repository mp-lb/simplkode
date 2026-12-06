import { useAtomValue } from "jotai"
import { QuickChatScreen } from "../quickChats/QuickChatScreen"
import { SessionsScreen } from "../sessions/SessionsScreen"
import { appScreenAtom } from "./appScreenAtom"

const shownClass = "flex min-h-0 flex-1 flex-col"

/**
 * Agents' sessions and quick chats, one shown at a time. Both stay mounted
 * so switching keeps each one's place; the hidden one is marked so its
 * shortcuts stand down.
 */
export function AppScreens() {
  const screen = useAtomValue(appScreenAtom)

  return (
    <>
      <div
        data-screen="agents"
        hidden={screen !== "agents"}
        className={screen === "agents" ? shownClass : "hidden"}
      >
        <SessionsScreen />
      </div>
      <div
        data-screen="quickChats"
        hidden={screen !== "quickChats"}
        className={screen === "quickChats" ? shownClass : "hidden"}
      >
        <QuickChatScreen />
      </div>
    </>
  )
}
