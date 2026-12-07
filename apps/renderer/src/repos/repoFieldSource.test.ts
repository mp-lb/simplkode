import { describe, expect, it } from "vitest"
import { repoFieldSource } from "./repoFieldSource"

const empty = { emoji: "", description: "", tags: [], setupCommand: "" }
const file = { ...empty, emoji: "🔧", tags: ["web"] }

describe("repoFieldSource", () => {
  it("says whether a value comes from the file, overrides it, or is the app's alone", () => {
    expect(repoFieldSource("emoji", empty, file)).toBe("file")
    expect(repoFieldSource("emoji", { ...empty, emoji: "🔧" }, file)).toBe(
      "override"
    )

    expect(
      repoFieldSource("description", { ...empty, description: "Mine" }, file)
    ).toBe("app")

    expect(repoFieldSource("description", empty, file)).toBeNull()
  })

  it("says nothing without a config file", () => {
    expect(repoFieldSource("emoji", { ...empty, emoji: "🔧" }, null)).toBeNull()
  })
})
