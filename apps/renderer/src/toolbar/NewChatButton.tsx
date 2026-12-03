import { useAtomValue } from "jotai"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { newChatAtom } from "../shortcuts/newChatAtom"
import { useShortcutLabel } from "../shortcuts/useShortcutLabel"

/**
 * The toolbar's "New chat" button: labelled and outlined, so it stands out
 * from the icon buttons beside it, at the same height as them.
 */
export function NewChatButton() {
  const newChat = useAtomValue(newChatAtom)
  const keys = useShortcutLabel("newChat")

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            onClick={() => newChat?.start()}
            className="mr-1 [-webkit-app-region:no-drag]"
          />
        }
      >
        <Plus data-icon="inline-start" />
        New chat
      </TooltipTrigger>
      {keys ? <TooltipContent>{keys}</TooltipContent> : null}
    </Tooltip>
  )
}
