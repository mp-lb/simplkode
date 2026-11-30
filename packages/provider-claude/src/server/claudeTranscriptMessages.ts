/** A message in a Claude transcript, as a person would read it. */
export interface ClaudeTranscriptMessage {
  /** `notice`: something that happened rather than something said, such as a background task finishing. */
  readonly role: "user" | "assistant" | "notice";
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

const blocksOf = (content: unknown): ReadonlyArray<Record<string, unknown>> =>
  typeof content === "string"
    ? [{ type: "text", text: content }]
    : Array.isArray(content)
      ? content.filter(isObject)
      : [];

/** Text a person wrote or should read: not the CLI's own tagged messages or interruption markers. */
const readable = (text: string): string | null => {
  const trimmed = text.trim();
  return trimmed === "" || trimmed.startsWith("<") || trimmed.startsWith("[Request interrupted")
    ? null
    : trimmed;
};

/**
 * A tool that only shows the user a message mid-turn, such as T3 Code's
 * `send_to_user`: its message is part of the conversation.
 */
const SEND_TO_USER_TOOL = /(^|__)send_to_user$/;

/**
 * The plain conversation in a Claude transcript (`<session id>.jsonl`): what
 * the person typed (including follow-ups sent while Claude worked) and what
 * Claude wrote back (including messages it sent mid-turn through a
 * `send_to_user` tool). A turn that a finished background task started is
 * a notice. Tool calls, their results, thinking, subagents, compaction
 * summaries, interruption markers and the CLI's own tagged messages
 * (`<command-name>` and the like) are left out.
 */
export function claudeTranscriptMessages(
  transcript: string,
): ReadonlyArray<ClaudeTranscriptMessage> {
  const messages: Array<ClaudeTranscriptMessage> = [];
  const push = (role: ClaudeTranscriptMessage["role"], text: string, entry: object) =>
    messages.push({
      role,
      text,
      at:
        "timestamp" in entry && typeof entry.timestamp === "string"
          ? entry.timestamp
          : (messages.at(-1)?.at ?? new Date(0).toISOString()),
    });

  for (const line of transcript.split("\n")) {
    const entry = parseLine(line);
    if (entry === null || entry.isMeta === true || entry.isSidechain === true) continue;

    // A follow-up sent while Claude worked is recorded as a queued command.
    if (entry.type === "attachment" && isObject(entry.attachment)) {
      const { attachment } = entry;
      const text =
        attachment.type === "queued_command" && typeof attachment.prompt === "string"
          ? readable(attachment.prompt)
          : null;
      if (text !== null) push("user", text, entry);
      continue;
    }

    if (
      (entry.type !== "user" && entry.type !== "assistant") ||
      entry.isCompactSummary === true ||
      !isObject(entry.message)
    ) {
      continue;
    }
    const blocks = blocksOf(entry.message.content);

    if (entry.type === "user") {
      if (
        blocks.some(
          (block) =>
            typeof block.text === "string" && block.text.trim().startsWith("<task-notification>"),
        )
      ) {
        push("notice", "A background task finished.", entry);
        continue;
      }
      const text = blocks
        .flatMap((block) =>
          block.type === "text" && typeof block.text === "string" ? [readable(block.text)] : [],
        )
        .filter((block) => block !== null)
        .join("\n\n");
      if (text !== "") push("user", text, entry);
      continue;
    }

    for (const block of blocks) {
      const text =
        block.type === "text" && typeof block.text === "string"
          ? readable(block.text)
          : block.type === "tool_use" &&
              typeof block.name === "string" &&
              SEND_TO_USER_TOOL.test(block.name) &&
              isObject(block.input) &&
              typeof block.input.message === "string"
            ? readable(block.input.message)
            : null;
      if (text !== null) push("assistant", text, entry);
    }
  }
  return messages;
}
