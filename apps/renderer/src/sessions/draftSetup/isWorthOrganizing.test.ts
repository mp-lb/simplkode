import { describe, expect, it } from "vitest"
import { isWorthOrganizing } from "./isWorthOrganizing"

describe("isWorthOrganizing", () => {
  it("skips a lone short word", () => {
    for (const text of ["", "  ", "x", "hi", " asdf "])
      expect(isWorthOrganizing(text)).toBe(false)
  })

  it("asks about two words or more, or one long one", () => {
    expect(isWorthOrganizing("fix login")).toBe(true)
    expect(isWorthOrganizing("https://github.com/acme/app/issues/12")).toBe(
      true
    )
  })
})
