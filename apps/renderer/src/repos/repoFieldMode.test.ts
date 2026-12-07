import { describe, expect, it } from "vitest"
import { repoFieldMode } from "./repoFieldMode"

const file = { emoji: "🔧", description: "", tags: ["web"], setupCommand: "" }

describe("repoFieldMode", () => {
  it("shows a file value read-only until it's overridden", () => {
    expect(repoFieldMode("emoji", new Set(), file)).toBe("inherited")
    expect(repoFieldMode("emoji", new Set(["emoji"]), file)).toBe("override")
  })

  it("leaves a field the file doesn't set as a plain field", () => {
    expect(repoFieldMode("description", new Set(), file)).toBe("own")
  })
})
