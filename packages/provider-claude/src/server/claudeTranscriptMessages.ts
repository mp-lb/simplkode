/** A message in a Claude transcript, as a person would read it. */
export interface ClaudeTranscriptMessage {
  readonly role: "user" | "assistant";
  readonly text: string;
  /** When Claude recorded it, as an ISO timestamp. */
  readonly at: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const parseLine = (line: string): Record<string, unknown> | null => {
  try {
    const parsed: unknown = JSON.parse(line);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const textBlocks = (content: unknown): ReadonlyArray<string> => {
  if (typeof content === "string") return [content];
  if (!Array.isArray(content)) return [];
  return content.flatMap((block: unknown) =>
    isObject(block) && block.type === "text" && typeof block.text === "string"
      ? [block.text]
      : [],
  );
};

/**
 * The plain conversation in a Claude transcript (`<session id>.jsonl`): what
 * the person typed and what Claude wrote back. Tool calls, their results,
 * thinking, subagents, compaction summaries, interruption markers and the CLI's
 * own tagged messages (`<command-name>`, `<task-notification>` and the like)
 * are left out.
 */
export function claudeTranscriptMessages(
  transcript: string,
): ReadonlyArray<ClaudeTranscriptMessage> {
  const messages: Array<ClaudeTranscriptMessage> = [];
  for (const line of transcript.split("\n")) {
    const entry = parseLine(line);
    if (
      entry === null ||
      (entry.type !== "user" && entry.type !== "assistant") ||
      entry.isMeta === true ||
      entry.isSidechain === true ||
      entry.isCompactSummary === true ||
      !isObject(entry.message)
    ) {
      continue;
    }
    const text = textBlocks(entry.message.content)
      .map((block) => block.trim())
      .filter(
        (block) =>
          block !== "" && !block.startsWith("<") && !block.startsWith("[Request interrupted"),
      )
      .join("\n\n");
    if (text === "") continue;
    messages.push({
      role: entry.type,
      text,
      at: typeof entry.timestamp === "string" ? entry.timestamp : new Date(0).toISOString(),
    });
  }
  return messages;
}
