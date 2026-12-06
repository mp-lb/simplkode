import { describe, expect, it } from "vitest"
import { loaderLevels } from "./loaderGrid"
import { scanLevels } from "./scanLevels"

const { lit, off, trail } = loaderLevels

describe("scanLevels", () => {
  it("lights a column with the one it left trailing", () => {
    expect(scanLevels(2, "column").slice(0, 4)).toEqual([off, trail, lit, off])
  })

  it("bounces back off the far edge", () => {
    expect(scanLevels(4, "column").slice(0, 4)).toEqual([off, off, lit, trail])
  })

  it("lights whole rows for a vertical scan", () => {
    expect(scanLevels(0, "row").slice(0, 4)).toEqual([lit, lit, lit, lit])
  })
})
