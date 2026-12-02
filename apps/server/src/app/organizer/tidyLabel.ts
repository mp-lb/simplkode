/** How long a label the organizer gives may be. */
const LABEL_MAX_LENGTH = 40;

/**
 * A label as the organizer may set it: one line, no surrounding quotes or
 * trailing punctuation, and cut at a word to fit. Empty when nothing's left.
 */
export function tidyLabel(raw: string): string {
  const label = raw
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/^["'`]+|["'`]+$/gu, "")
    .replace(/[.!?,;:]+$/u, "")
    .trim();
  if (label.length <= LABEL_MAX_LENGTH) return label;
  const cut = label.slice(0, LABEL_MAX_LENGTH + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (
    lastSpace > 0 ? cut.slice(0, lastSpace) : cut.slice(0, LABEL_MAX_LENGTH)
  ).trim();
}
