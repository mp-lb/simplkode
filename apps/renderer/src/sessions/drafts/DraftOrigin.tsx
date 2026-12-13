import { Bot } from "lucide-react"

/**
 * Which chat's agent created a draft, and the draft's short ref, which the
 * agent and the user can both name it by.
 */
export function DraftOrigin({
  chat,
  draftRef,
}: {
  /** The creating chat's title, or null once it's gone. */
  chat: string | null
  draftRef: string
}) {
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Bot className="size-3.5 shrink-0" />
      <span className="truncate">
        Drafted by{" "}
        {chat ? <span className="font-medium">{chat}</span> : "an agent"}
      </span>
      <span aria-hidden>·</span>
      <code title="This draft's ref" className="shrink-0 font-mono">
        {draftRef}
      </code>
    </p>
  )
}
