import { describe, expect, it } from "vitest"
import { displayRemoteUrl } from "./displayRemoteUrl"

describe("displayRemoteUrl", () => {
  it("drops the scheme", () => {
    expect(displayRemoteUrl("https://github.com/acme/app")).toBe(
      "github.com/acme/app"
    )
  })

  it("drops a trailing .git or slash", () => {
    expect(displayRemoteUrl("https://github.com/acme/app.git")).toBe(
      "github.com/acme/app"
    )

    expect(displayRemoteUrl("https://github.com/acme/app/")).toBe(
      "github.com/acme/app"
    )
  })
})
