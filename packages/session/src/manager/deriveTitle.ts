const maxLength = 60;

/** Names a session after the first line of its first message. */
export const deriveTitle = (text: string): string => {
  const firstLine = text.trim().split("\n")[0]?.trim() ?? "";
  if (firstLine.length <= maxLength) return firstLine || "New session";
  return `${firstLine.slice(0, maxLength - 1).trimEnd()}…`;
};
