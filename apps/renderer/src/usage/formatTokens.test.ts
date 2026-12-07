import { describe, expect, it } from "vitest"
import { formatTokens } from "./formatTokens"

describe("formatTokens", () => {
  it("shortens counts with K, M and B", () => {
    expect(formatTokens(0)).toBe("0")
    expect(formatTokens(950)).toBe("950")
    expect(formatTokens(4_200)).toBe("4.2K")
    expect(formatTokens(31_400_000)).toBe("31M")
    expect(formatTokens(2_500_000_000)).toBe("2.5B")
  })
})
