import { describe, expect, it } from "vitest"
import { formatAgo } from "./formatAgo"

describe("formatAgo", () => {
  it("says how long ago, briefly", () => {
    expect(formatAgo(0, 30_000)).toBe("just now")
    expect(formatAgo(0, 5 * 60_000)).toBe("5 min ago")
    expect(formatAgo(0, 3 * 60 * 60_000)).toBe("3 h ago")
  })
})
