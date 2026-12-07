const maxLength = 40

/**
 * A quick chat's label when the user hasn't named it: the start of its
 * message, on one line, cut at a word to at most 40 characters (the
 * organizer's limit for agents). Null while there's no message.
 */
export function quickChatLabel(text: string): string | null {
  const line = text.replace(/\s+/g, " ").trim()
  if (line === "") return null
  if (line.length <= maxLength) return line

  const cut = line.slice(0, maxLength - 1)
  const space = cut.lastIndexOf(" ")

  return `${(space > maxLength / 2 ? cut.slice(0, space) : cut).trimEnd()}…`
}
