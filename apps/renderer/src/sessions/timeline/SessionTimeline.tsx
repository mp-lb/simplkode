import type { Session } from "@mp-lb/simplcode-session"
import { LoaderIcon } from "lucide-react"
import { TimelineItem } from "./TimelineItem"
import { useStickToBottom } from "./useStickToBottom"

export function SessionTimeline({ session }: { session: Session }) {
  const ref = useStickToBottom<HTMLDivElement>(session.items)
  const last = session.items.at(-1)

  const waiting =
    session.status === "running" &&
    !(last?.kind === "assistant_message" && last.streaming)

  return (
    <div ref={ref} className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-6">
        {session.items.map((item) => (
          <TimelineItem key={item.id} item={item} />
        ))}
        {waiting ? (
          <LoaderIcon
            aria-label="Working"
            className="size-4 animate-spin text-muted-foreground"
          />
        ) : null}
      </div>
    </div>
  )
}
