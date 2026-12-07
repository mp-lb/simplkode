import { describe, expect, it } from "vitest"
import { withoutFileCopies } from "./withoutFileCopies"

const file = {
  emoji: "🔧",
  description: "Planner",
  tags: ["web"],
  setupCommand: "",
}

describe("withoutFileCopies", () => {
  it("drops overrides that only repeat the file, keeping real ones", () => {
    expect(
      withoutFileCopies(
        { emoji: "🔧", description: "Mine", tags: ["web"], setupCommand: "x" },
        file
      )
    ).toEqual({ emoji: "", description: "Mine", tags: [], setupCommand: "x" })
  })
})
