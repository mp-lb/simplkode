// Shorter than this, and only one word, a message is too short to organize.
const MIN_LENGTH = 20

/**
 * Whether a message says enough to be worth asking the organizer about. A
 * lone short word ("x", "hi", "asdf") can't name an agent, and a call
 * takes seconds, so it's answered as empty without one.
 */
export const isWorthOrganizing = (text: string) => {
  const trimmed = text.trim()
  return trimmed.length >= MIN_LENGTH || trimmed.split(/\s+/u).length >= 2
}
