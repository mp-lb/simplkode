/**
 * Replaces `[rangeStart, rangeEnd]` in `text` with `replacement`. When
 * `replacement` ends in a space, swallows one existing space right after the
 * range so inserting a mention before existing text doesn't leave two spaces.
 */
export const replaceMentionRange = (
  text: string,
  rangeStart: number,
  rangeEnd: number,
  replacement: string
): { readonly text: string; readonly cursor: number } => {
  const safeStart = Math.max(0, Math.min(text.length, rangeStart))
  const safeEnd = Math.max(safeStart, Math.min(text.length, rangeEnd))

  const adjustedEnd =
    replacement.endsWith(" ") && text[safeEnd] === " " ? safeEnd + 1 : safeEnd

  return {
    text: `${text.slice(0, safeStart)}${replacement}${text.slice(adjustedEnd)}`,
    cursor: safeStart + replacement.length,
  }
}
