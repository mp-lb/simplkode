import type { Lock } from "@mp-lb/simplkode-app"
import { SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { sessionLockClaims } from "./sessionLockClaims"

const claim = (id: string) => ({
  sessionId: SessionId.make(id),
  note: "",
  since: "2026-12-13T00:00:00.000Z",
})

const lock = (name: string, holder: string | null, queue: string[]): Lock => ({
  name,
  description: name,
  holder: holder === null ? null : claim(holder),
  queue: queue.map(claim),
  createdAt: "2026-12-13T00:00:00.000Z",
})

describe("sessionLockClaims", () => {
  it("lists held locks first, then queued ones with their place", () => {
    const locks = [
      lock("a", "x", ["me"]),
      lock("b", "me", []),
      lock("c", "x", ["y", "me"]),
    ]

    expect(
      sessionLockClaims(locks, SessionId.make("me")).map(({ lock, place }) => [
        lock.name,
        place,
      ])
    ).toEqual([
      ["b", null],
      ["a", 1],
      ["c", 2],
    ])
  })
})
