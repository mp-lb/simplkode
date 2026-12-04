import { describe, expect, it } from "vitest"
import { navigableSections } from "./navigableSections"

const ids = (sections: ReturnType<typeof navigableSections>) =>
  sections.map(({ id }) => id)

describe("navigableSections", () => {
  it("is the open sections with rows, passing over needs attention", () => {
    expect(
      ids(
        navigableSections([
          { id: "attention", rows: ["x"], open: true },
          { id: "pinned", rows: ["p"], open: false },
          { id: "idle", rows: [], open: true },
          { id: "working", rows: ["w"], open: true },
          { id: "archived", rows: ["a"], open: true },
        ])
      )
    ).toEqual(["working", "archived"])
  })

  it("falls back to Idle and Working even when collapsed, then to none", () => {
    expect(
      ids(
        navigableSections([
          { id: "attention", rows: ["x"], open: true },
          { id: "pinned", rows: ["p"], open: false },
          { id: "idle", rows: ["i"], open: false },
          { id: "working", rows: ["w"], open: false },
          { id: "archived", rows: ["a"], open: false },
        ])
      )
    ).toEqual(["idle", "working"])

    expect(
      navigableSections([
        { id: "archived", rows: ["a"], open: false },
        { id: "idle", rows: [], open: true },
      ])
    ).toEqual([])
  })
})
