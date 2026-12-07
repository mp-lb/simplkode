import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/**
 * Switches a new chat between an agent and a quick chat: a question for a
 * model, with no tools, files or repos. A small icon button in the new
 * chat's header, so it stays out of the way; its tooltip says what it does.
 */
export function KindToggle({
  quickChat,
  onToggle,
}: {
  quickChat: boolean
  onToggle: () => void
}) {
  const label = quickChat
    ? "Quick chat: no tools, files or repos. Click for an agent"
    : "Quick chat: ask a model without an agent"

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Quick chat"
            aria-pressed={quickChat}
            className={cn(quickChat && "bg-accent text-accent-foreground")}
            onClick={onToggle}
          />
        }
      >
        <MessageCircle />
      </TooltipTrigger>
      {/* Below, like the header's other buttons. */}
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}
