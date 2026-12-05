import type { MentionTrigger } from "./MentionTrigger"

const isWhitespace = (char: string): boolean => /\s/.test(char)

/** Money like `$5`, `€9.99`, `$10k` isn't a skill trigger. */
const isCurrencyAmount = (query: string): boolean =>
  /^\.?[0-9][0-9,._]*(?:[kKmMbBtT]|[eE][0-9]+)?[.,;:!?)]*$/.test(query)

/** A second slash or backslash makes the whole word a filesystem path, not a command. */
const isPathWord = (
  text: string,
  wordStart: number,
  cursor: number
): boolean => {
  let wordEnd = cursor

  while (wordEnd < text.length && !isWhitespace(text[wordEnd] ?? "")) {
    wordEnd += 1
  }

  return /[/\\]/.test(text.slice(wordStart + 1, wordEnd))
}

/**
 * Detects an active `/`, `$`, or `@` mention trigger ending at `cursor`, or
 * null when the caret isn't inside a mention token.
 */
export const detectMentionTrigger = (
  text: string,
  cursorInput: number
): MentionTrigger | null => {
  const cursor = Math.max(0, Math.min(text.length, Math.floor(cursorInput)))
  let index = cursor - 1

  while (index >= 0 && !isWhitespace(text[index] ?? "")) {
    index -= 1
  }

  const rangeStart = index + 1
  const token = text.slice(rangeStart, cursor)

  if (token.startsWith("/")) {
    if (isPathWord(text, rangeStart, cursor)) return null
    return {
      kind: "command",
      query: token.slice(1),
      rangeStart,
      rangeEnd: cursor,
    }
  }

  const skillPrefix = /^\p{Sc}/u.exec(token)

  if (skillPrefix) {
    const query = token.slice(skillPrefix[0].length)
    if (isCurrencyAmount(query)) return null
    return {
      kind: "skill",
      query,
      rangeStart,
      rangeEnd: cursor,
    }
  }

  if (token.startsWith("@")) {
    return {
      kind: "file",
      query: token.slice(1),
      rangeStart,
      rangeEnd: cursor,
    }
  }

  return null
}
