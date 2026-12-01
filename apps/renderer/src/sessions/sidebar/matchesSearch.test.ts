import { describe, expect, it } from "vitest"
import { matchesSearch } from "./matchesSearch"

describe("matchesSearch", () => {
  it("matches everything when empty", () => {
    expect(matchesSearch(["anything"], "  ")).toBe(true)
  })

  it("needs every word, in any of the texts, ignoring case", () => {
    expect(matchesSearch(["Matter schema", "for Bond"], "bond matter")).toBe(
      true
    )

    expect(matchesSearch(["Matter schema", null], "matter nexus")).toBe(false)
  })
})
