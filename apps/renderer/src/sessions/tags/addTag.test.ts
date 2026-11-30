import { describe, expect, it } from "vitest"
import { addTag } from "./addTag"

describe("addTag", () => {
  it("adds a new tag at the end", () => {
    expect(addTag(["a"], "b")).toEqual(["a", "b"])
  })

  it("keeps the list when the tag is there in any case", () => {
    expect(addTag(["Bug"], "bug")).toEqual(["Bug"])
  })
})
