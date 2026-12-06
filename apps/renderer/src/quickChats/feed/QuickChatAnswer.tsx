import type { QuickChatMessage } from "@mp-lb/simplcode-app"
import { MessageCopy } from "../../chat/MessageCopy"
import { MessageMarkdown } from "../../chat/MessageMarkdown"
import { MessageTimestamp } from "../../chat/MessageTimestamp"
import { WorkingLoader } from "../../components/workingLoader/WorkingLoader"
import { ProviderIcon } from "../../sessions/model/ProviderIcon"

/**
 * A model's answer: its Markdown as it arrives, then who answered, when,
 * and copy. A stopped answer says so; a failed one says why.
 */
export function QuickChatAnswer({ message }: { message: QuickChatMessage }) {
  const streaming = message.status === "streaming"

  return (
    <div className="group flex min-w-0 flex-col gap-1.5 px-1 py-0.5">
      {message.text !== "" ? (
        <MessageMarkdown text={message.text} streaming={streaming} />
      ) : null}
      {streaming && message.text === "" ? (
        <WorkingLoader label="Answering" className="my-1" />
      ) : null}
      {message.status === "failed" ? (
        <p role="alert" className="text-sm text-destructive">
          {message.error ?? "The answer failed."}
        </p>
      ) : null}
      {message.status === "stopped" ? (
        <p className="text-xs text-muted-foreground">Stopped</p>
      ) : null}
      {streaming ? null : (
        <div className="flex items-center gap-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
          <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <ProviderIcon
              providerId={message.model.provider}
              className="size-3 shrink-0"
            />
            <span className="truncate">{message.model.model}</span>
          </span>
          <MessageTimestamp at={message.createdAt} />
          {message.text !== "" ? <MessageCopy text={message.text} /> : null}
        </div>
      )}
    </div>
  )
}
