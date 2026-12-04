import { describe, expect, it } from "vitest"
import { isDue } from "./isDue"

const mondays = { type: "weekly", days: [1], time: "09:00" } as const

const local = (y: number, m: number, d: number, h = 0) =>
  new Date(y, m - 1, d, h)

describe("isDue", () => {
  it("isn't due for a one-off draft", () => {
    expect(isDue({ schedule: null, lastLaunchedAt: null }, Date.now())).toBe(
      false
    )
  })

  it("comes due at the next time after the last launch", () => {
    // Launched on Saturday 2026-12-05; due Monday 9:00.
    const draft = {
      schedule: mondays,
      lastLaunchedAt: local(2026, 12, 5, 12).toISOString(),
    }

    expect(isDue(draft, local(2026, 12, 7, 8).getTime())).toBe(false)
    expect(isDue(draft, local(2026, 12, 7, 9).getTime())).toBe(true)
  })

  it("stays due however many times pass", () => {
    const draft = {
      schedule: mondays,
      lastLaunchedAt: local(2026, 12, 5, 12).toISOString(),
    }

    expect(isDue(draft, local(2027, 1, 20).getTime())).toBe(true)
  })
})
