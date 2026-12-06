import { MessageCopyButton } from "../sessions/feed/t3like/components/chat/MessageCopyButton"

/** Copies a message's text, as the agent feed's messages do. */
export function MessageCopy({ text }: { text: string }) {
  return <MessageCopyButton text={text} variant="ghost" />
}
