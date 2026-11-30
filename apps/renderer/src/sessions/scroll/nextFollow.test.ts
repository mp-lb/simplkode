import { describe, expect, it } from "vitest"
import { nextFollow } from "./nextFollow"

describe("nextFollow", () => {
  it("follows again whenever the bottom is reached", () => {
    expect(nextFollow(false, { atBottom: true, intent: null })).toBe(true)
    expect(nextFollow(false, { atBottom: true, intent: "up" })).toBe(true)
  })

  it("releases when the person moves away from the bottom", () => {
    expect(nextFollow(true, { atBottom: false, intent: "up" })).toBe(false)
    expect(nextFollow(true, { atBottom: false, intent: "unknown" })).toBe(false)
  })

  it("keeps following through scrolls the person did not make", () => {
    expect(nextFollow(true, { atBottom: false, intent: null })).toBe(true)
  })

  it("keeps following while the person moves down", () => {
    expect(nextFollow(true, { atBottom: false, intent: "down" })).toBe(true)
  })

  it("stays released until the bottom is reached", () => {
    expect(nextFollow(false, { atBottom: false, intent: "down" })).toBe(false)
    expect(nextFollow(false, { atBottom: false, intent: null })).toBe(false)
  })
})
