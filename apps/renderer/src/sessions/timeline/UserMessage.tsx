import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import type { ChatMessage } from "~/types"
import { MessageAttachments } from "./MessageAttachments"

/** A message the user sent, with its attachments. */
export function UserMessage({
  environmentId,
  message,
}: {
  environmentId: EnvironmentId
  message: ChatMessage
}) {
  return (
    <div className="ml-auto flex max-w-[80%] flex-col items-end gap-2">
      {message.attachments && message.attachments.length > 0 ? (
        <MessageAttachments
          environmentId={environmentId}
          attachments={message.attachments}
        />
      ) : null}
      {message.text ? (
        <div className="bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
          {message.text}
        </div>
      ) : null}
    </div>
  )
}
