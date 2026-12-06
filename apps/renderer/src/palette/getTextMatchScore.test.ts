import { describe, expect, it } from "vitest"
import { getTextMatchScore } from "./getTextMatchScore"

describe("getTextMatchScore", () => {
  it("ranks exact over prefix over word prefix over substring over all words", () => {
    expect(getTextMatchScore("Settings", "settings")).toBe(5)
    expect(getTextMatchScore("Settings page", "settings")).toBe(4)
    expect(getTextMatchScore("Open settings", "set")).toBe(3)
    expect(getTextMatchScore("Resettable", "set")).toBe(2)
    expect(getTextMatchScore("Fix the login bug", "bug login")).toBe(1)
  })

  it("is 0 when nothing matches", () => {
    expect(getTextMatchScore("Settings", "repos")).toBe(0)
    expect(getTextMatchScore("", "repos")).toBe(0)
  })
})
