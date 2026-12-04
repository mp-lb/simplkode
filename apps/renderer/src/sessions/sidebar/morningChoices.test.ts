import { describe, expect, it } from "vitest"
import { morningChoices } from "./morningChoices"

const ends = (now: Date) =>
  morningChoices(now).map((c) => [c.label, c.until] as const)

describe("morningChoices", () => {
  it("skips Thursday when it's tomorrow", () => {
    // Wednesday 2 December 2026.
    expect(ends(new Date(2026, 11, 2, 15, 30))).toEqual([
      ["Monday morning", new Date(2026, 11, 7, 9, 0)],
      ["First Monday of January", new Date(2027, 0, 4, 9, 0)],
    ])
  })

  it("offers Thursday and the Monday after next from a Monday", () => {
    expect(ends(new Date(2026, 11, 7, 8, 0))).toEqual([
      ["Thursday morning", new Date(2026, 11, 10, 9, 0)],
      ["Next Monday morning", new Date(2026, 11, 14, 9, 0)],
      ["First Monday of January", new Date(2027, 0, 4, 9, 0)],
    ])
  })

  it("skips Monday when it's tomorrow", () => {
    // Sunday 27 December 2026.
    expect(ends(new Date(2026, 11, 27, 20, 0))).toEqual([
      ["Thursday morning", new Date(2026, 11, 31, 9, 0)],
      ["First Monday of January", new Date(2027, 0, 4, 9, 0)],
    ])
  })

  it("shows the first Monday of next month once when it's next Monday", () => {
    // Thursday 31 December 2026; Monday 4 January is both.
    expect(ends(new Date(2026, 11, 31, 10, 0))).toEqual([
      ["Monday morning", new Date(2027, 0, 4, 9, 0)],
    ])
  })
})
