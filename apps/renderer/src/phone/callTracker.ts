/** One call a client made over a stream, as seen in its messages. */
export type TrackedCall = {
  readonly path: string
  readonly tag: string
  readonly startedAt: number
  /** When its first chunk or result arrived; null while it hasn't. */
  readonly firstAt: number | null
  /** When it finished; null while it's still open (a live stream). */
  readonly endedAt: number | null
  readonly chunks: number
  readonly bytes: number
  /** Acks the phone sent: the server waits for each before the next chunk. */
  readonly acks: number
}

type RpcMessage = {
  readonly _tag?: unknown
  readonly id?: unknown
  readonly requestId?: unknown
  readonly tag?: unknown
}

const kept = 100

// A socket message is one RPC message or a batch of them, as JSON.
const messagesIn = (data: string): ReadonlyArray<RpcMessage> => {
  try {
    const value = JSON.parse(data) as unknown
    const all = Array.isArray(value) ? value : [value]

    return all.filter(
      (message): message is RpcMessage =>
        typeof message === "object" && message !== null
    )
  } catch {
    return []
  }
}

/**
 * Times the calls the phone's clients make, from the RPC messages on their
 * streams: when each was sent, when its first answer came, when it ended,
 * and how many chunks, bytes and acks it took. For Connection details.
 */
export function callTracker(onChange: () => void) {
  let calls: ReadonlyArray<TrackedCall> = []
  // Open calls, by stream and request id.
  const open = new Map<string, TrackedCall>()

  const key = (stream: number, id: unknown) => `${stream}:${String(id)}`

  const update = (id: string, change: (call: TrackedCall) => TrackedCall) => {
    const call = open.get(id)
    if (!call) return
    const next = change(call)
    calls = calls.map((existing) => (existing === call ? next : existing))
    if (next.endedAt === null) open.set(id, next)
    else open.delete(id)
  }

  return {
    calls: () => calls,

    /** A message the phone sent on `stream` (to `path`). */
    sent: (stream: number, path: string, data: string) => {
      const now = Date.now()

      for (const message of messagesIn(data)) {
        if (message._tag === "Request" && typeof message.tag === "string") {
          const call: TrackedCall = {
            path,
            tag: message.tag,
            startedAt: now,
            firstAt: null,
            endedAt: null,
            chunks: 0,
            bytes: 0,
            acks: 0,
          }

          calls = [...calls.slice(1 - kept), call]
          open.set(key(stream, message.id), call)
        } else if (message._tag === "Ack") {
          update(key(stream, message.requestId), (call) => ({
            ...call,
            acks: call.acks + 1,
          }))
        }
      }

      onChange()
    },

    /** A message the computer sent on `stream`. */
    received: (stream: number, data: string) => {
      const now = Date.now()
      const messages = messagesIn(data)

      for (const message of messages) {
        const tag = message._tag
        if (tag !== "Chunk" && tag !== "Exit") continue

        update(key(stream, message.requestId), (call) => ({
          ...call,
          firstAt: call.firstAt ?? now,
          endedAt: tag === "Exit" ? now : null,
          chunks: call.chunks + (tag === "Chunk" ? 1 : 0),
          bytes: call.bytes + data.length / messages.length,
        }))
      }

      onChange()
    },

    /** The stream ended, so its open calls did too. */
    ended: (stream: number) => {
      const now = Date.now()

      for (const id of [...open.keys()])
        if (id.startsWith(`${stream}:`))
          update(id, (call) => ({ ...call, endedAt: now }))

      onChange()
    },
  }
}
