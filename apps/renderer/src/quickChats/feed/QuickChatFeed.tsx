import type { QuickChatMessage } from "@mp-lb/simplcode-app"
import { QuickChatAnswer } from "./QuickChatAnswer"
import { QuickChatQuestion } from "./QuickChatQuestion"

/**
 * A quick chat's messages: questions and answers, nothing else. Much
 * simpler than an agent's feed, which shows tool work, subagents and more.
 */
export function QuickChatFeed({
  messages,
}: {
  messages: ReadonlyArray<QuickChatMessage>
}) {
  return messages.map((message) =>
    message.role === "user" ? (
      <QuickChatQuestion key={message.id} message={message} />
    ) : (
      <QuickChatAnswer key={message.id} message={message} />
    )
  )
}
