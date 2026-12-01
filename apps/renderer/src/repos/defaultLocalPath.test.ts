import { describe, expect, it } from "vitest"
import { defaultLocalPath } from "./defaultLocalPath"

describe("defaultLocalPath", () => {
  it("puts the repo in the folder under its slug", () => {
    expect(defaultLocalPath("~/Work/", " app ")).toBe("~/Work/app")
  })

  it("is empty without a folder or a slug", () => {
    expect(defaultLocalPath(null, "app")).toBe("")
    expect(defaultLocalPath("~/Work", " ")).toBe("")
  })
})
