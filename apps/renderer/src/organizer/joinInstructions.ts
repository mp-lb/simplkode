/** Organizer instructions from a label paragraph and tag paragraphs, either of which may be blank. */
export function joinInstructions(labels: string, tags: string): string {
  return [labels.trim(), tags.trim()].filter((part) => part !== "").join("\n\n")
}
