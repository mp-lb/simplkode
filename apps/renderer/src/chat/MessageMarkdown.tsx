import ChatMarkdown from "../sessions/feed/t3like/components/ChatMarkdown"

/** A message's Markdown, rendered as the agent feed renders answers. */
export function MessageMarkdown({
  text,
  streaming = false,
}: {
  text: string
  streaming?: boolean
}) {
  return <ChatMarkdown text={text} cwd={undefined} isStreaming={streaming} />
}
