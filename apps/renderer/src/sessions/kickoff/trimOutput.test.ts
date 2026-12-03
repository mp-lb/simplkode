import { describe, expect, it } from "vitest"
import { OUTPUT_LIMIT, trimOutput } from "./trimOutput"

describe("trimOutput", () => {
  it("adds text while it fits", () => {
    expect(trimOutput("a\n", "b\n")).toBe("a\nb\n")
  })

  it("keeps the last whole lines once it's too long", () => {
    const line = "x".repeat(99) + "\n"
    const output = trimOutput(line.repeat(OUTPUT_LIMIT / 100), "last\n")

    expect(output.startsWith("[earlier output trimmed]\nx")).toBe(true)
    expect(output.endsWith("last\n")).toBe(true)
    expect(output.length).toBeLessThanOrEqual(OUTPUT_LIMIT + 30)
  })
})
