import type { UserEntry } from "@mp-lb/simplcode-sessions"
import { MessageAttachments } from "./MessageAttachments"

/** A prompt the user sent, with its attachments. */
export function UserMessage({ entry }: { entry: UserEntry }) {
  return (
    <div className="ml-auto flex max-w-[80%] flex-col items-end gap-2">
      {entry.attachments.length > 0 ? (
        <MessageAttachments attachments={entry.attachments} />
      ) : null}
      {entry.text ? (
        <div className="bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
          {entry.text}
        </div>
      ) : null}
    </div>
  )
}
