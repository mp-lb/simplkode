import { describe, expect, it } from "vitest"
import { snoozeChoices } from "./snoozeChoices"

const choice = (list: "quick" | "lengths", label: string) => {
  const found = snoozeChoices[list].find((c) => c.label === label)
  if (!found) throw new Error(`No snooze choice ${label}`)
  return found
}

// A Wednesday afternoon in the local time zone.
const wednesday = new Date(2026, 11, 2, 15, 30)

describe("snoozeChoices", () => {
  it("offers 13 increasing lengths from 20 minutes to a month", () => {
    const ends = snoozeChoices.lengths.map((c) => c.until(wednesday).getTime())

    expect(ends).toHaveLength(13)
    expect(ends).toEqual([...ends].sort((a, b) => a - b))
    expect(snoozeChoices.lengths[0]?.label).toBe("20 minutes")
    expect(snoozeChoices.lengths.at(-1)?.label).toBe("1 month")
  })

  it("adds minutes to now", () => {
    expect(choice("quick", "20 minutes").until(wednesday).getTime()).toBe(
      wednesday.getTime() + 20 * 60 * 1000
    )
  })

  it("adds hours to now", () => {
    expect(choice("lengths", "3 hours").until(wednesday).getTime()).toBe(
      wednesday.getTime() + 3 * 60 * 60 * 1000
    )
  })

  it("ends lengths of a day or more at 9:00 local time", () => {
    expect(choice("lengths", "5 days").until(wednesday)).toEqual(
      new Date(2026, 11, 7, 9, 0)
    )

    expect(choice("lengths", "1 month").until(wednesday)).toEqual(
      new Date(2027, 0, 2, 9, 0)
    )
  })

  it("ends tomorrow at 9:00 local time", () => {
    expect(choice("quick", "Tomorrow").until(wednesday)).toEqual(
      new Date(2026, 11, 3, 9, 0)
    )
  })
})
