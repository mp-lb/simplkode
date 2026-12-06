import { describe, expect, it } from "vitest"
import { loaderLevels } from "./loaderGrid"
import { spiralLevels } from "./spiralLevels"

describe("spiralLevels", () => {
  it("runs two snakes of three dots on opposite sides", () => {
    const levels = spiralLevels(0)

    expect(levels.filter((level) => level === loaderLevels.lit)).toHaveLength(2)
    expect(levels.filter((level) => level === loaderLevels.trail)).toHaveLength(
      4
    )

    // Heads at the top left corner and the bottom right corner.
    expect(levels[0]).toBe(loaderLevels.lit)
    expect(levels[15]).toBe(loaderLevels.lit)
  })

  it("leaves the middle dark", () => {
    for (let frame = 0; frame < 12; frame++) {
      const levels = spiralLevels(frame)

      for (const middle of [5, 6, 9, 10])
        expect(levels[middle]).toBe(loaderLevels.off)
    }
  })
})
