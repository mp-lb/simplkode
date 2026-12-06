import type { QuickChatMessage } from "@mp-lb/simplcode-app"
import { MessageCopy } from "../../chat/MessageCopy"
import { MessageTimestamp } from "../../chat/MessageTimestamp"

/** A question in a quick chat: the user's bubble, with its time and copy on hover. */
export function QuickChatQuestion({ message }: { message: QuickChatMessage }) {
  return (
    <div className="group flex flex-col items-end gap-1">
      <div className="max-w-[80%] min-w-0 bg-message p-3 text-sm whitespace-pre-wrap text-message-foreground [overflow-wrap:anywhere]">
        {message.text}
      </div>
      <div className="flex items-center gap-2 pe-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
        <MessageTimestamp at={message.createdAt} />
        <MessageCopy text={message.text} />
      </div>
    </div>
  )
}
