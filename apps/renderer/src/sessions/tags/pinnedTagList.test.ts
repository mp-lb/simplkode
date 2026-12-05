import { describe, expect, it } from "vitest"
import { movePinnedTag, togglePinnedTag } from "./pinnedTagList"

describe("togglePinnedTag", () => {
  it("pins a tag last", () => {
    expect(togglePinnedTag(["a"], "b")).toEqual(["a", "b"])
  })

  it("unpins a pinned tag", () => {
    expect(togglePinnedTag(["a", "b", "c"], "b")).toEqual(["a", "c"])
  })

  it("pins nothing more once full", () => {
    const full = ["a", "b", "c", "d", "e", "f", "g", "h", "i"]

    expect(togglePinnedTag(full, "j")).toEqual(full)
  })
})

describe("movePinnedTag", () => {
  it("moves a tag before another", () => {
    expect(movePinnedTag(["a", "b", "c"], "c", "a", "before")).toEqual([
      "c",
      "a",
      "b",
    ])
  })

  it("moves a tag after another", () => {
    expect(movePinnedTag(["a", "b", "c"], "a", "b", "after")).toEqual([
      "b",
      "a",
      "c",
    ])
  })

  it("leaves the order alone when dropped on itself or an unpinned tag", () => {
    expect(movePinnedTag(["a", "b"], "a", "a", "after")).toEqual(["a", "b"])
    expect(movePinnedTag(["a", "b"], "a", "x", "after")).toEqual(["a", "b"])
  })
})
