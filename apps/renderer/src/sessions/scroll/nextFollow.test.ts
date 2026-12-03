import { describe, expect, it } from "vitest"
import { nextFollow } from "./nextFollow"

describe("nextFollow", () => {
  it("follows again whenever the bottom is reached", () => {
    expect(nextFollow(false, { distance: 0, intent: null })).toBe(true)
    expect(nextFollow(false, { distance: 40, intent: "up" })).toBe(true)
  })

  it("hands following back when the person moves down to near the bottom", () => {
    expect(nextFollow(false, { distance: 100, intent: "down" })).toBe(true)
    expect(nextFollow(false, { distance: 101, intent: "down" })).toBe(false)
  })

  it("does not hand back near the bottom without moving down", () => {
    expect(nextFollow(false, { distance: 80, intent: "up" })).toBe(false)
    expect(nextFollow(false, { distance: 80, intent: null })).toBe(false)
  })

  it("releases when the person moves away from the bottom", () => {
    expect(nextFollow(true, { distance: 41, intent: "up" })).toBe(false)
    expect(nextFollow(true, { distance: 200, intent: "unknown" })).toBe(false)
  })

  it("keeps following through scrolls the person did not make", () => {
    expect(nextFollow(true, { distance: 200, intent: null })).toBe(true)
  })

  it("keeps following while the person moves down", () => {
    expect(nextFollow(true, { distance: 200, intent: "down" })).toBe(true)
  })

  it("stays released until the bottom is reached", () => {
    expect(nextFollow(false, { distance: 200, intent: "down" })).toBe(false)
    expect(nextFollow(false, { distance: 200, intent: null })).toBe(false)
  })
})
