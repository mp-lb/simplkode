import type { Draft } from "@mp-lb/simplkode-app"

const MAX = 60

/** A draft's title, or else the start of its text, or else "Untitled draft". */
export function draftTitle(draft: Pick<Draft, "title" | "text">): string {
  if (draft.title?.trim()) return draft.title.trim()

  const line =
    draft.text.split("\n").find((candidate) => candidate.trim() !== "") ?? ""

  const trimmed = line.trim()
  if (trimmed === "") return "Untitled draft"

  return trimmed.length > MAX ? `${trimmed.slice(0, MAX - 1)}…` : trimmed
}
