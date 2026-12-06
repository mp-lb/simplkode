import { describe, expect, it } from "vitest"
import { formatBytes } from "./formatBytes"

describe("formatBytes", () => {
  it("picks a unit, with a decimal below 10", () => {
    expect(formatBytes(512)).toBe("512 B")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(4.25 * 1024 ** 3)).toBe("4.3 GB")
    expect(formatBytes(120 * 1024 ** 2)).toBe("120 MB")
  })
})
