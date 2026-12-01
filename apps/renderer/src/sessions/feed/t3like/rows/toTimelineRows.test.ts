import {
  SessionId,
  type Entry,
  type SessionStatus,
  type Transcript,
} from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { toTimelineRows } from "./toTimelineRows"

const transcript = (status: SessionStatus, entries: Entry[]): Transcript =>
  ({
    session: { id: SessionId.make("s"), status },
    entries,
    requests: [],
    queue: [],
  }) as unknown as Transcript

const prompt: Entry = {
  type: "user",
  id: "u1",
  at: "2026-12-02T10:00:00.000Z",
  text: "Hi",
  attachments: [],
}
const reply: Entry = {
  type: "assistant",
  id: "a1",
  at: "2026-12-02T10:00:05.000Z",
  text: "Hello",
  streaming: true,
}

describe("toTimelineRows", () => {
  it("makes one row per entry while idle", () => {
    expect(toTimelineRows(transcript("idle", [prompt, reply]))).toEqual([
      { kind: "entry", id: "u1", entry: prompt },
      { kind: "entry", id: "a1", entry: reply },
    ])
  })

  it("adds a working row timed from the latest prompt while running", () => {
    expect(
      toTimelineRows(transcript("running", [prompt, reply])).at(-1)
    ).toEqual({
      kind: "working",
      id: "working-indicator-row",
      createdAt: "2026-12-02T10:00:00.000Z",
    })
  })

  it("has no start time without a prompt", () => {
    expect(toTimelineRows(transcript("running", [])).at(-1)).toMatchObject({
      kind: "working",
      createdAt: null,
    })
  })
})
