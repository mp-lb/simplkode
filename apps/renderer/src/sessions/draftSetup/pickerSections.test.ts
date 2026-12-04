import { describe, expect, it } from "vitest"
import { pickerSections } from "./pickerSections"

const same = (name: string) => name

describe("pickerSections", () => {
  it("puts each choice in the first section it's in", () => {
    const sections = pickerSections(
      { current: ["a"], recent: ["a", "b"], all: ["a", "b", "c"] },
      [],
      same
    )

    expect(sections).toEqual({ current: ["a"], recent: ["b"], rest: ["c"] })
  })

  it("leaves out what's already picked", () => {
    const sections = pickerSections(
      { current: ["a"], recent: ["b"], all: ["a", "b", "c"] },
      ["a", "b"],
      same
    )

    expect(sections).toEqual({ current: [], recent: [], rest: ["c"] })
  })

  it("keeps each section's own order", () => {
    const sections = pickerSections(
      { current: [], recent: ["c", "a"], all: ["a", "b", "c"] },
      [],
      same
    )

    expect(sections).toEqual({ current: [], recent: ["c", "a"], rest: ["b"] })
  })
})
