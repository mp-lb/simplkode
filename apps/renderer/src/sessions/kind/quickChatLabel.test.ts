import { describe, expect, it } from "vitest"
import { quickChatLabel } from "./quickChatLabel"

describe("quickChatLabel", () => {
  it("is the message on one line while it's short", () => {
    expect(quickChatLabel("  What is\n a monad?  ")).toBe("What is a monad?")
  })

  it("cuts a long message at a word, within 40 characters", () => {
    const label = quickChatLabel(
      "How do I configure TypeScript project references for a monorepo?"
    )

    expect(label).toBe("How do I configure TypeScript project…")
    expect(label!.length).toBeLessThanOrEqual(40)
  })

  it("cuts a long word mid-way", () => {
    expect(quickChatLabel("x".repeat(60))).toBe(`${"x".repeat(39)}…`)
  })

  it("is null without a message", () => {
    expect(quickChatLabel(" \n ")).toBeNull()
  })
})
