import { describe, expect, it } from "vitest"
import { forEachLimited } from "./forEachLimited"

describe("forEachLimited", () => {
  it("runs every item, never more than the limit at once", async () => {
    let running = 0
    let peak = 0
    const done: number[] = []
    await forEachLimited([1, 2, 3, 4, 5], 2, async (item) => {
      running++
      peak = Math.max(peak, running)
      await new Promise((resolve) => setTimeout(resolve, 5))
      done.push(item)
      running--
    })

    expect(done.sort()).toEqual([1, 2, 3, 4, 5])
    expect(peak).toBe(2)
  })
})
