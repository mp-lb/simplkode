import { describe, expect, it } from "vitest"
import { sleepSeconds } from "./sleepSeconds"

describe("sleepSeconds", () => {
  it("reads plain sleeps, with or without a unit", () => {
    expect(sleepSeconds("sleep 600")).toBe(600)
    expect(sleepSeconds("sleep 10m && echo done")).toBe(600)
    expect(sleepSeconds("  sleep 1.5h; date")).toBe(5400)
  })

  it("leaves out anything else", () => {
    expect(sleepSeconds("npm run dev")).toBeNull()
    expect(sleepSeconds("sleep $DELAY")).toBeNull()
    expect(sleepSeconds("sleep 5x")).toBeNull()
  })
})
