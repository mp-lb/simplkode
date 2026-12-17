import type { SessionId } from "@mp-lb/simplkode-sessions"
import { Bot } from "lucide-react"
import { useDraftCreator } from "./useDraftCreator"

export function DraftOrigin({
  createdBy,
  draftRef,
}: {
  createdBy: SessionId
  draftRef: string
}) {
  const creator = useDraftCreator(createdBy)

  return (
    <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Bot className="size-3.5 shrink-0" />
      <span className="shrink-0">Drafted by</span>
      {creator.open ? (
        <button
          type="button"
          className="truncate underline underline-offset-2 hover:text-foreground"
          title={creator.title}
          onClick={creator.open}
        >
          {creator.title}
        </button>
      ) : (
        <span className="truncate">{creator.title}</span>
      )}
      <span aria-hidden>·</span>
      <span title="This draft's ref" className="shrink-0">
        {draftRef}
      </span>
    </p>
  )
}
