/**
 * Organizer instructions as their label paragraph (up to the first blank
 * line) and the rest, the tag paragraphs: what each preset replaces.
 */
export function splitInstructions(text: string): {
  labels: string
  tags: string
} {
  const at = text.indexOf("\n\n")
  return at === -1
    ? { labels: text.trim(), tags: "" }
    : { labels: text.slice(0, at).trim(), tags: text.slice(at + 2).trim() }
}
