import { describe, expect, it } from "vitest"
import { formatKeys } from "./formatKeys"

describe("formatKeys", () => {
  it("shows mod as ⌘ on macOS and Ctrl elsewhere", () => {
    expect(formatKeys("mod+n", true)).toEqual([["⌘", "N"]])
    expect(formatKeys("mod+n", false)).toEqual([["Ctrl", "N"]])
  })

  it("lists each alternative", () => {
    expect(formatKeys("j,down", false)).toEqual([["J"], ["↓"]])
    expect(formatKeys("mod+slash", false)).toEqual([["Ctrl", "/"]])
  })
})
