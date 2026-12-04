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
 * The toolbar's "New chat" button: labelled, so it stands out from the icon
 * buttons beside it, and ghost like them so the heights line up.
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
            variant="ghost"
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
