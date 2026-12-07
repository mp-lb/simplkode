import type { SessionId } from "@mp-lb/simplkode-sessions"
import { ArrowLeft, Bot, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SessionView } from "../SessionView"

type SubagentPaneProps = {
  trail: ReadonlyArray<SessionId>
  onOpen: (from: number, id: SessionId) => void
  onBack: () => void
  onClose: () => void
  /** Off beside the parent, so the stop shortcut stops the parent. */
  stopShortcut?: boolean
}

/**
 * The side pane T3 Code opens a subagent in: the subagent's own session
 * beside its parent's. A subagent's own subagents open in its place, and
 * back returns to the one that started them.
 */
export function SubagentPane({
  trail,
  onOpen,
  onBack,
  onClose,
  stopShortcut = true,
}: SubagentPaneProps) {
  const id = trail.at(-1)

  if (!id) return null

  return (
    <aside aria-label="Subagent" className="flex h-full min-h-0 flex-col">
      <SessionView
        key={id}
        id={id}
        onOpenSession={(child) => onOpen(trail.length, child)}
        stopShortcut={stopShortcut}
        headerStart={
          trail.length > 1 ? (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Back to the parent subagent"
              onClick={onBack}
            >
              <ArrowLeft />
            </Button>
          ) : (
            <Bot
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          )
        }
        headerEnd={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Close subagent"
            onClick={onClose}
          >
            <X />
          </Button>
        }
      />
    </aside>
  )
}
