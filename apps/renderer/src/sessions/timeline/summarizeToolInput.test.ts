import { describe, expect, it } from "vitest"
import { summarizeToolInput } from "./summarizeToolInput"

describe("summarizeToolInput", () => {
  it("prefers a description, then other common fields", () => {
    expect(summarizeToolInput({ command: "ls", description: "List" })).toBe(
      "List"
    )

    expect(summarizeToolInput({ file_path: "/a.ts" })).toBe("/a.ts")
  })

  it("uses only the first line", () => {
    expect(summarizeToolInput({ command: "a\nb" })).toBe("a")
  })

  it("returns nothing for unknown input", () => {
    expect(summarizeToolInput({ other: 1 })).toBe("")
    expect(summarizeToolInput(null)).toBe("")
  })
})
