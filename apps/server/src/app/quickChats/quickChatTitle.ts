/** How long a quick chat's title may be. */
const MAX_TITLE_LENGTH = 80;

/** A quick chat's title: its first question's first line, shortened. */
export function quickChatTitle(question: string): string {
  const line =
    question
      .split(/\r?\n/)
      .find((text) => text.trim() !== "")
      ?.trim() ?? "Quick chat";

  return line.length > MAX_TITLE_LENGTH
    ? `${line.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`
    : line;
}
