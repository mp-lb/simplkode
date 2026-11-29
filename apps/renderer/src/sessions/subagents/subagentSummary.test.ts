import { describe, expect, it } from "vitest"
import { subagentSummary } from "./subagentSummary"

describe("subagentSummary", () => {
  it("is null without a result", () => {
    expect(subagentSummary(null)).toBeNull()
    expect(subagentSummary("  \n\n")).toBeNull()
  })

  it("takes the first line with text", () => {
    expect(subagentSummary("\n17 × 23 = 391\n\nDone.")).toBe("17 × 23 = 391")
  })

  it("drops markdown markers", () => {
    expect(subagentSummary("## Result\nmore")).toBe("Result")
    expect(subagentSummary("- 399 is the answer")).toBe("399 is the answer")
  })
})
