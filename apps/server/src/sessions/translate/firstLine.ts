/** The first non-empty line of `text`, at most `max` characters long. */
export const firstLine = (text: string, max = 200): string => {
  const line =
    text.split("\n").find((candidate) => candidate.trim().length > 0) ?? "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
};
