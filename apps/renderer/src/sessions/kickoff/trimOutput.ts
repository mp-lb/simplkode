// A step keeps at most this much of its output: the end, where errors are.
export const OUTPUT_LIMIT = 200_000

const TRIMMED = "[earlier output trimmed]\n"

/** `output` with `text` added, keeping only its last `OUTPUT_LIMIT` characters. */
export const trimOutput = (output: string, text: string) => {
  const joined = output + text
  if (joined.length <= OUTPUT_LIMIT) return joined

  const tail = joined.slice(-OUTPUT_LIMIT)
  const lineStart = tail.indexOf("\n") + 1

  return TRIMMED + tail.slice(lineStart)
}
