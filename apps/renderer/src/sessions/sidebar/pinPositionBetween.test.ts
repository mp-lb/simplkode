import { describe, expect, it } from "vitest"
import { pinPositionBetween } from "./pinPositionBetween"

describe("pinPositionBetween", () => {
  it("goes halfway between two chats", () => {
    expect(pinPositionBetween(1, 2)).toBe(1.5)
  })

  it("goes one past either end", () => {
    expect(pinPositionBetween(3, null)).toBe(4)
    expect(pinPositionBetween(null, 1)).toBe(0)
  })

  it("is 0 alone", () => {
    expect(pinPositionBetween(null, null)).toBe(0)
  })
})
