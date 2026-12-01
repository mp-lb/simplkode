import { describe, expect, it } from "vitest"
import { appendBlock } from "./appendBlock"

describe("appendBlock", () => {
  it("is the block alone for an empty draft", () => {
    expect(appendBlock("  \n", "> quote")).toBe("> quote")
  })

  it("leaves one blank line after the draft", () => {
    expect(appendBlock("Hi\n\n\n", "> quote")).toBe("Hi\n\n> quote")
  })
})
