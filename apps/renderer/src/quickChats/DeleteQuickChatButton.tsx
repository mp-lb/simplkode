import type { QuickChatId } from "@mp-lb/simplcode-app"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"

/** Deletes a quick chat for good. Quick chats are throwaway, so it doesn't ask. */
export function DeleteQuickChatButton({
  id,
  onDeleted,
}: {
  id: QuickChatId
  onDeleted: () => void
}) {
  const connection = useSessionsConnection()

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Delete quick chat"
            disabled={!connection}
            onClick={() => {
              if (!connection) return
              void callSessions(connection.app.deleteQuickChat({ id })).then(
                (result) => {
                  if (result.ok) onDeleted()
                }
              )
            }}
          />
        }
      >
        <Trash2 />
      </TooltipTrigger>
      <TooltipContent>Delete quick chat</TooltipContent>
    </Tooltip>
  )
}
