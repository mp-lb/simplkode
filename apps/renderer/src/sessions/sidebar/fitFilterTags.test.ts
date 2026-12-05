import { describe, expect, it } from "vitest"
import { fitFilterTags } from "./fitFilterTags"

const none = new Set<number>()

describe("fitFilterTags", () => {
  it("returns empty lists for no tags", () => {
    expect(
      fitFilterTags({
        availableWidth: 200,
        chipWidths: [],
        required: none,
        overflowWidths: [],
        gap: 4,
      })
    ).toEqual({ shown: [], overflow: [], wraps: false })
  })

  it("shows every tag with no overflow when all fit on one line", () => {
    expect(
      fitFilterTags({
        availableWidth: 190,
        chipWidths: [60, 60, 60],
        required: none,
        overflowWidths: [28, 28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [0, 1, 2], overflow: [], wraps: false })
  })

  it("overflows trailing optional chips and reserves room for the +N button", () => {
    // 3 chips (180) + 2 gaps (8) + gap (4) + +2 (28) = 220
    expect(
      fitFilterTags({
        availableWidth: 220,
        chipWidths: [60, 60, 60, 60, 60],
        required: none,
        overflowWidths: [28, 28, 28, 28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [0, 1, 2], overflow: [3, 4], wraps: false })
  })

  it("pulls a required overflow tag into the single line by displacing optional chips", () => {
    // Tag 4 is required; tags 0, 1, 4 fit with +2 in 220px without wrapping.
    expect(
      fitFilterTags({
        availableWidth: 220,
        chipWidths: [60, 60, 60, 60, 60],
        required: new Set([4]),
        overflowWidths: [28, 28, 28, 28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [0, 1, 4], overflow: [2, 3], wraps: false })
  })

  it("accounts for wider two-digit +N overflow indicators", () => {
    // 1 chip (60) + gap (4) + +10 (38) = 102 > 100, so 0 optional chips fit
    // wait: with 11 chips, keeping 1 leaves +10 (width 38 -> 102 > 100);
    // keeping 0 leaves +11 (width 38 <= 100).
    const chipWidths = Array.from({ length: 11 }, () => 60)

    const overflowWidths = Array.from({ length: 11 }, (_, i) =>
      i + 1 >= 10 ? 38 : 28
    )

    expect(
      fitFilterTags({
        availableWidth: 100,
        chipWidths,
        required: none,
        overflowWidths,
        gap: 4,
      })
    ).toEqual({
      shown: [],
      overflow: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      wraps: false,
    })
  })

  it("wraps only when required tags themselves exceed one line, leaving optional tags in overflow", () => {
    expect(
      fitFilterTags({
        availableWidth: 150,
        chipWidths: [60, 60, 60, 60],
        required: new Set([1, 2, 3]),
        overflowWidths: [28, 28, 28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [1, 2, 3], overflow: [0], wraps: true })
  })

  it("wraps when every tag is required and they exceed one line", () => {
    expect(
      fitFilterTags({
        availableWidth: 100,
        chipWidths: [60, 60],
        required: new Set([0, 1]),
        overflowWidths: [28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [0, 1], overflow: [], wraps: true })
  })

  it("moves all optional tags to overflow without wrapping on a very narrow bar", () => {
    expect(
      fitFilterTags({
        availableWidth: 40,
        chipWidths: [60, 60],
        required: none,
        overflowWidths: [28, 28],
        gap: 4,
      })
    ).toEqual({ shown: [], overflow: [0, 1], wraps: false })
  })
})
