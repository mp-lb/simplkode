import type { QueuedPrompt } from "@mp-lb/simplkode-sessions"
import { Pencil, SendHorizontal, X } from "lucide-react"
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

  return (
    <section aria-label="Queued" className="flex flex-col border bg-muted/30">
      <p className="px-3 pt-1.5 text-xs text-muted-foreground">
        {queue.length} queued
      </p>
      <ol>
        {queue.map((prompt) => (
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
        ))}
      </ol>
    </section>
  )
}
