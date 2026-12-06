import { ArrowUp, ListPlus, Square } from "lucide-react"
import type { ComponentType } from "react"
import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatKeys } from "../../shortcuts/formatKeys"
import { useModHeld } from "./useModHeld"

type ComposerPrimaryActionProps = {
  /** Names the send button, as "Launch"; an arrow icon otherwise. */
  sendLabel?: string | undefined
  sendingLabel?: string | undefined
  sendIcon: ComponentType
  sending: boolean
  canSend: boolean
  /** The box has something to send, even if it can't be sent yet. */
  hasContent: boolean
  running: boolean
  /** Set when a running turn can take queued messages. */
  onQueue?: (() => void) | undefined
  onStop?: (() => void) | undefined
}

/**
 * The composer's one button, as in T3 Code: Stop while a turn runs and the box
 * is empty, otherwise Send. While running, Send steers; holding Mod turns it
 * into Queue.
 */
export function ComposerPrimaryAction({
  sendLabel,
  sendingLabel,
  sendIcon: SendIcon,
  sending,
  canSend,
  hasContent,
  running,
  onQueue,
  onStop,
}: ComposerPrimaryActionProps) {
  const modHeld = useModHeld(running && onQueue !== undefined)

  if (running && onStop && !hasContent && !sending) {
    return (
      <Button
        type="button"
        size="icon"
        variant="destructive"
        aria-label="Stop"
        onClick={onStop}
      >
        <Square className="fill-current" />
      </Button>
    )
  }

  if (sendLabel) {
    // While sending it shows a spinner rather than greying out.
    return (
      <Button type="submit" aria-busy={sending} disabled={!canSend && !sending}>
        {sending ? (sendingLabel ?? sendLabel) : sendLabel}
        {sending ? (
          <Spinner label="Sending" className="size-4" />
        ) : (
          <SendIcon />
        )}
      </Button>
    )
  }

  if (!running || !onQueue) {
    return (
      <Button type="submit" size="icon" aria-label="Send" disabled={!canSend}>
        <ArrowUp />
      </Button>
    )
  }

  const mod = formatKeys("mod")[0]?.[0]

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="submit"
            size="icon"
            aria-label={modHeld ? "Queue" : "Send"}
            disabled={!canSend}
            onClick={(event) => {
              if (!(event.metaKey || event.ctrlKey)) return

              event.preventDefault()
              onQueue()
            }}
          />
        }
      >
        {modHeld ? <ListPlus /> : <ArrowUp />}
      </TooltipTrigger>
      <TooltipContent>
        Click to steer, {mod}-click or {mod}+Enter to queue
      </TooltipContent>
    </Tooltip>
  )
}
