import { describe, expect, it } from "vitest"
import { modeForStep } from "./modeForStep"

const steps = Array.from({ length: 1000 }, (_, step) => step)

describe("modeForStep", () => {
  it("spirals about one step in five", () => {
    const spirals = steps.filter((step) => modeForStep(step) === "spiral")

    expect(spirals.length).toBeGreaterThan(150)
    expect(spirals.length).toBeLessThan(250)
  })

  it("alternates the scans on the other steps", () => {
    for (const step of steps) {
      const mode = modeForStep(step)

      if (mode !== "spiral")
        expect(mode).toBe(step % 2 === 0 ? "horizontal_scan" : "vertical_scan")
    }
  })
})
