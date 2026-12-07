import { describe, expect, it } from "vitest"
import { loaderLevels } from "./loaderGrid"
import { orbitLevels } from "./orbitLevels"

describe("orbitLevels", () => {
  it("lights one dot, starting at the top left corner", () => {
    const levels = orbitLevels(0)

    expect(levels.filter((level) => level === loaderLevels.lit)).toHaveLength(1)
    expect(levels[0]).toBe(loaderLevels.lit)
  })

  it("moves clockwise one edge dot every two frames", () => {
    expect(orbitLevels(1)[0]).toBe(loaderLevels.lit)
    expect(orbitLevels(2)[1]).toBe(loaderLevels.lit)
    // Down the right side after the top row.
    expect(orbitLevels(6)[3]).toBe(loaderLevels.lit)
    expect(orbitLevels(8)[7]).toBe(loaderLevels.lit)
  })

  it("never lights the middle", () => {
    for (let tick = 0; tick < 24; tick++) {
      const levels = orbitLevels(tick)

      for (const middle of [5, 6, 9, 10])
        expect(levels[middle]).toBe(loaderLevels.off)
    }
  })
})
