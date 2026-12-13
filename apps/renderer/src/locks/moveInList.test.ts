import { describe, expect, it } from "vitest"
import { moveInList } from "./moveInList"

describe("moveInList", () => {
  it("moves an item up or down", () => {
    expect(moveInList(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"])
    expect(moveInList(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"])
    expect(moveInList(["a", "b", "c"], 1, 1)).toEqual(["a", "b", "c"])
  })
})
