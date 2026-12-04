import { describe, expect, it } from "vitest"
import { sortTags } from "./sortTags"

describe("sortTags", () => {
  it("sorts alphabetically, ignoring case", () => {
    expect(sortTags(["ui", "Bug", "api"])).toEqual(["api", "Bug", "ui"])
  })
})
