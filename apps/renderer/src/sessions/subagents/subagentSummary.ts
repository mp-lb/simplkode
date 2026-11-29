/**
 * The one line a subagent's timeline item shows from its result: the first
 * line with text, without markdown heading or list markers. Null when there's
 * no result yet.
 */
export function subagentSummary(detail: string | null): string | null {
  const line = detail
    ?.split("\n")
    .map((text) => text.replace(/^\s*(?:#+|[-*>]|\d+\.)\s+/, "").trim())
    .find((text) => text !== "")

  return line ?? null
}
