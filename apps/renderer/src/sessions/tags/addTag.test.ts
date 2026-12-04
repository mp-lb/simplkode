import { describe, expect, it } from "vitest"
import { addTag } from "./addTag"

describe("addTag", () => {
  it("adds a new tag in alphabetical order", () => {
    expect(addTag(["a", "c"], "b")).toEqual(["a", "b", "c"])
  })

  it("keeps the list when the tag is there in any case", () => {
    expect(addTag(["Bug"], "bug")).toEqual(["Bug"])
  })
})
