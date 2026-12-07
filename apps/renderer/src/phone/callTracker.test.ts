import { afterEach, describe, expect, it, vi } from "vitest"
import { callTracker } from "./callTracker"
import { callSummary } from "./callSummary"

afterEach(() => {
  vi.useRealTimers()
})

describe("callTracker", () => {
  it("times a streamed call from its request to its exit", () => {
    vi.useFakeTimers({ now: 0 })
    const tracker = callTracker(() => {})
    tracker.sent(
      1,
      "/sessions",
      JSON.stringify({ _tag: "Request", id: "7", tag: "watchFeed" })
    )

    vi.setSystemTime(300)
    tracker.received(
      1,
      JSON.stringify({ _tag: "Chunk", requestId: "7", values: [1] })
    )

    tracker.sent(
      1,
      "/sessions",
      JSON.stringify({ _tag: "Ack", requestId: "7" })
    )

    vi.setSystemTime(900)
    tracker.received(1, JSON.stringify([{ _tag: "Exit", requestId: "7" }]))

    const [call] = tracker.calls()
    expect(call).toMatchObject({
      path: "/sessions",
      tag: "watchFeed",
      firstAt: 300,
      endedAt: 900,
      chunks: 1,
      acks: 1,
    })

    expect(callSummary(call!)).toMatch(
      /^first 0.3s · done 0.9s · 1 chunks · 1 acks/
    )
  })

  it("ends a stream's open calls when the stream closes", () => {
    const tracker = callTracker(() => {})
    tracker.sent(
      2,
      "/app",
      JSON.stringify({ _tag: "Request", id: 1, tag: "labels" })
    )

    tracker.ended(2)
    expect(tracker.calls()[0]?.endedAt).not.toBeNull()
  })
})
