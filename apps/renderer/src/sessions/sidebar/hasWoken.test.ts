import { describe, expect, it } from "vitest"
import { hasWoken } from "./hasWoken"

const now = Date.parse("2026-12-05T10:00:00Z")

describe("hasWoken", () => {
  it("isn't woken without a snooze, or while it's on", () => {
    expect(hasWoken({ snoozedUntil: null, readAt: null }, now)).toBe(false)
    expect(
      hasWoken({ snoozedUntil: "2026-12-05T11:00:00Z", readAt: null }, now)
    ).toBe(false)
  })

  it("is woken once the snooze ends, until the chat is read", () => {
    const snoozedUntil = "2026-12-05T09:00:00Z"
    expect(
      hasWoken({ snoozedUntil, readAt: "2026-12-05T08:00:00Z" }, now)
    ).toBe(true)

    expect(
      hasWoken({ snoozedUntil, readAt: "2026-12-05T09:30:00Z" }, now)
    ).toBe(false)
  })
})
