import type { SectionId } from "./SectionId"

/**
 * The section `step` places from `current` among those with chats, wrapping
 * round. With no current section, moving forward starts at the first.
 */
export function stepSection(
  withChats: ReadonlyArray<SectionId>,
  current: SectionId | null,
  step: 1 | -1
): SectionId | null {
  if (withChats.length === 0) return null

  const index = current === null ? -1 : withChats.indexOf(current)
  if (index === -1) return step === 1 ? withChats[0]! : withChats.at(-1)!

  return withChats[(index + step + withChats.length) % withChats.length]!
}
