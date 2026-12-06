import { useAtom } from "jotai"
import { Bot, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { appScreenAtom } from "../appScreen/appScreenAtom"

/**
 * Switches the window between agents and quick chats, each keeping its own
 * place. "New chat" starts one of whichever is showing.
 */
export function ScreenSwitch() {
  const [screen, setScreen] = useAtom(appScreenAtom)

  return (
    <div
      role="tablist"
      aria-label="Chat kind"
      className="mr-1 flex items-center [-webkit-app-region:no-drag]"
    >
      <Button
        role="tab"
        size="sm"
        variant={screen === "agents" ? "secondary" : "ghost"}
        aria-selected={screen === "agents"}
        onClick={() => setScreen("agents")}
      >
        <Bot data-icon="inline-start" />
        Agents
      </Button>
      <Button
        role="tab"
        size="sm"
        variant={screen === "quickChats" ? "secondary" : "ghost"}
        aria-selected={screen === "quickChats"}
        onClick={() => setScreen("quickChats")}
      >
        <MessageCircle data-icon="inline-start" />
        Quick chats
      </Button>
    </div>
  )
}
