import { describe, expect, it } from "vitest"
import { parseSidebarWidth } from "./parseSidebarWidth"
import { sidebarWidth } from "./sidebarWidth"

describe("parseSidebarWidth", () => {
  it("falls back to the default width when missing or invalid", () => {
    expect(parseSidebarWidth(null)).toBe(sidebarWidth.default)
    expect(parseSidebarWidth("null")).toBe(sidebarWidth.default)
    expect(parseSidebarWidth('"50%"')).toBe(sidebarWidth.default)
    expect(parseSidebarWidth("not-json")).toBe(sidebarWidth.default)
    expect(parseSidebarWidth("100")).toBe(sidebarWidth.default)
  })

  it("keeps valid stored pixel widths and rounds decimals", () => {
    expect(parseSidebarWidth("360")).toBe(360)
    expect(parseSidebarWidth("280.6")).toBe(281)
  })
})
