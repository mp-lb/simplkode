import type { Entry } from "@mp-lb/simplcode-sessions";

/** How much of each message, and of the whole conversation, the organizer reads. */
const MESSAGE_MAX_LENGTH = 2000;
const CONVERSATION_MAX_LENGTH = 8000;

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}…`;

/**
 * A session's messages as plain text for the organizer: the user's prompts
 * and the agent's replies, without tool work. The first prompt always stays;
 * past that, the latest messages that fit.
 */
export function conversationText(entries: ReadonlyArray<Entry>): string {
  const lines = entries.flatMap((entry) =>
    entry.type === "user"
      ? [
          `User: ${clip(entry.text.trim() || "(attachments only)", MESSAGE_MAX_LENGTH)}`,
        ]
      : entry.type === "assistant" && entry.text.trim() !== ""
        ? [`Agent: ${clip(entry.text.trim(), MESSAGE_MAX_LENGTH)}`]
        : [],
  );
  const [first, ...rest] = lines;
  if (first === undefined) return "";
  const kept: Array<string> = [];
  let length = first.length;
  for (const line of rest.toReversed()) {
    if (length + line.length > CONVERSATION_MAX_LENGTH) {
      kept.unshift("[Earlier messages left out]");
      break;
    }
    kept.unshift(line);
    length += line.length;
  }
  return [first, ...kept].join("\n\n");
}
