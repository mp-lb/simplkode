import { describe, expect, it } from "vitest"
import { firstChat } from "./firstChat"

describe("firstChat", () => {
  it("is the first row in an open section, passing over needs attention", () => {
    expect(
      firstChat([
        { id: "attention", rows: ["x"], open: true },
        { id: "pinned", rows: ["p"], open: false },
        { id: "idle", rows: [], open: true },
        { id: "working", rows: ["w"], open: true },
      ])
    ).toBe("w")
  })

  it("falls back to Idle or Working even when collapsed, then to none", () => {
    expect(
      firstChat([
        { id: "pinned", rows: ["p"], open: false },
        { id: "idle", rows: ["i"], open: false },
        { id: "archived", rows: ["a"], open: false },
      ])
    ).toBe("i")

    expect(
      firstChat([
        { id: "archived", rows: ["a"], open: false },
        { id: "idle", rows: [], open: true },
      ])
    ).toBeNull()
  })
})
