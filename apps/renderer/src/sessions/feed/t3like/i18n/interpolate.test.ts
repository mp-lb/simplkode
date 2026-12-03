import { describe, expect, it } from "vitest"
import { interpolate } from "./interpolate"

describe("interpolate", () => {
  it("fills placeholders and leaves unknown ones", () => {
    expect(interpolate("Read {path} {extra}", { path: "a.ts" })).toBe(
      "Read a.ts {extra}"
    )
  })

  it("picks the plural form and fills it", () => {
    const message =
      "{count, plural, one {Changed {count} file} other {Changed # files}}"
    expect(interpolate(message, { count: 1 })).toBe("Changed 1 file")
    expect(interpolate(message, { count: 3 })).toBe("Changed 3 files")
  })

  it("leaves a plural without its value for a later fill", () => {
    const message = "{count, plural, one {a} other {b}}"
    expect(interpolate(message)).toBe(message)
  })
})
