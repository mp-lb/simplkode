import type { QueuedPrompt } from "@mp-lb/simplkode-sessions"
import { ChevronRight, Pencil, SendHorizontal, X } from "lucide-react"
import { ActionButton } from "../ActionButton"

/**
 * The prompts waiting for the agent's current turn to end, after T3 Code's
 * queued runs control: send one now, take it back to edit, or remove it.
 */
export function QueuedPrompts({
  queue,
  onSendNow,
  onEdit,
  onRemove,
}: {
  queue: readonly QueuedPrompt[]
  onSendNow: (prompt: QueuedPrompt) => void
  onEdit: (prompt: QueuedPrompt) => void
  onRemove: (prompt: QueuedPrompt) => void
}) {
  if (queue.length === 0) return null

  const count = queue.filter(
    (prompt) => prompt.systemSummary === undefined
  ).length

  return (
    <section aria-label="Queued" className="flex flex-col border bg-muted/30">
      {count > 0 && (
        <p className="px-3 pt-1.5 text-xs text-muted-foreground">
          {count} queued
        </p>
      )}
      <ol className="max-h-48 overflow-y-auto">
        {queue.map((prompt) =>
          prompt.systemSummary !== undefined ? (
            <li key={prompt.id}>
              <details className="group px-3 py-1 text-xs text-muted-foreground">
                <summary className="flex cursor-pointer items-center gap-1">
                  <ChevronRight
                    aria-hidden
                    className="size-3 shrink-0 group-open:rotate-90"
                  />
                  <span className="truncate">{prompt.systemSummary}</span>
                  <span className="shrink-0">· Awaiting agent</span>
                </summary>
                <pre className="pt-1 wrap-anywhere whitespace-pre-wrap select-text">
                  {prompt.text}
                </pre>
              </details>
            </li>
          ) : (
            <li
              key={prompt.id}
              className="flex items-center gap-1 py-0.5 pr-1 pl-3"
            >
              <p className="min-w-0 flex-1 truncate text-sm">
                {prompt.text || prompt.attachmentNames.join(", ")}
              </p>
              <ActionButton label="Send now" onClick={() => onSendNow(prompt)}>
                <SendHorizontal />
              </ActionButton>
              <ActionButton
                label="Edit in the composer"
                onClick={() => onEdit(prompt)}
              >
                <Pencil />
              </ActionButton>
              <ActionButton
                label="Remove from queue"
                onClick={() => onRemove(prompt)}
              >
                <X />
              </ActionButton>
            </li>
          )
        )}
      </ol>
    </section>
  )
}
