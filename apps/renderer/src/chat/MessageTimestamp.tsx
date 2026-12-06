import { useMessages } from "gt-react"
import { SharedTooltipTrigger } from "../sessions/feed/t3like/components/ui/shared-tooltip"
import {
  formatChatTimestampTooltip,
  formatDayAwareTimestamp,
} from "../sessions/feed/t3like/timestampFormat"

/**
 * When a message was sent, as the agent feed shows it (the time, with the
 * day once it isn't today), and the full date on hover.
 */
export function MessageTimestamp({ at }: { at: string }) {
  const m = useMessages()

  return (
    <SharedTooltipTrigger
      render={<p className="text-xs text-muted-foreground tabular-nums" />}
      label={formatChatTimestampTooltip(at, "locale", m)}
    >
      {formatDayAwareTimestamp(at, "locale", undefined, undefined, m)}
    </SharedTooltipTrigger>
  )
}
