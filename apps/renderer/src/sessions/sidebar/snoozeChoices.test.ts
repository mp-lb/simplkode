import { describe, expect, it } from "vitest"
import { snoozeChoices } from "./snoozeChoices"

const choice = (label: string) => {
  const found = snoozeChoices.find((c) => c.label === label)
  if (!found) throw new Error(`No snooze choice ${label}`)
  return found
}

// A Wednesday afternoon in the local time zone.
const wednesday = new Date(2026, 11, 2, 15, 30)

describe("snoozeChoices", () => {
  it("adds hours to now", () => {
    expect(choice("3 hours").until(wednesday).getTime()).toBe(
      wednesday.getTime() + 3 * 60 * 60 * 1000
    )
  })

  it("ends tomorrow at 9:00 local time", () => {
    expect(choice("Tomorrow morning").until(wednesday)).toEqual(
      new Date(2026, 11, 3, 9, 0)
    )
  })

  it("ends next Monday at 9:00 local time", () => {
    expect(choice("Next week").until(wednesday)).toEqual(
      new Date(2026, 11, 7, 9, 0)
    )

    // From a Monday, the Monday after.
    expect(choice("Next week").until(new Date(2026, 11, 7, 8, 0))).toEqual(
      new Date(2026, 11, 14, 9, 0)
    )
  })
})
