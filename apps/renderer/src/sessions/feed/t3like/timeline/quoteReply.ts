/**
 * A reply's quote for the composer: the response as a Markdown blockquote.
 * Stands in for T3's response context record, which Simplcode's composer
 * doesn't have.
 */
export function quoteReply(text: string): string {
  const quoted = text
    .trim()
    .split("\n")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n")

  return `${quoted}\n\n`
}
