import type { TrackedCall } from "./callTracker"

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`

/**
 * One line about a call: how long its first answer took, how long it took
 * in all (or that it's still open), and its chunks, acks and size.
 */
export const callSummary = (call: TrackedCall) => {
  const first =
    call.firstAt === null
      ? "waiting"
      : `first ${seconds(call.firstAt - call.startedAt)}`

  const end =
    call.endedAt === null
      ? "open"
      : `done ${seconds(call.endedAt - call.startedAt)}`

  const size = `${Math.round(call.bytes / 1024)} KB`

  return `${first} · ${end} · ${call.chunks} chunks · ${call.acks} acks · ${size}`
}
