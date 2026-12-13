import { describe, expect, it } from "vitest"
import { placeLabel } from "./placeLabel"

describe("placeLabel", () => {
  it("says next, then ordinals", () => {
    expect(placeLabel(1)).toBe("next")
    expect(placeLabel(2)).toBe("2nd in line")
    expect(placeLabel(3)).toBe("3rd in line")
    expect(placeLabel(11)).toBe("11th in line")
    expect(placeLabel(21)).toBe("21st in line")
  })
})
