import { describe, expect, it } from "vitest"
import { moreSnoozeChoices } from "./moreSnoozeChoices"

const labels = (now: Date) => moreSnoozeChoices(now).map((c) => c.label)

describe("moreSnoozeChoices", () => {
  it("puts named mornings among the lengths, soonest first", () => {
    // Wednesday 2 December 2026, afternoon.
    expect(labels(new Date(2026, 11, 2, 15, 30))).toEqual([
      "20 minutes",
      "1 hour",
      "2 hours",
      "3 hours",
      "6 hours",
      "12 hours",
      "Tomorrow",
      "2 days",
      "3 days",
      // "5 days" is Monday morning, so only the name stays.
      "Monday",
      "1 week",
      "2 weeks",
      // "1 month" (2 January) is close to the first Monday.
      "First Monday of January",
    ])
  })

  it("leaves out lengths that end close to a named morning", () => {
    // Friday 4 December 2026, evening: "5 days" (Wednesday) and "1 week"
    // (Friday) sit either side of Thursday.
    expect(labels(new Date(2026, 11, 4, 18, 40))).toEqual([
      "20 minutes",
      "1 hour",
      "2 hours",
      "3 hours",
      "6 hours",
      "12 hours",
      "Tomorrow",
      "2 days",
      "Monday",
      "Thursday",
      "2 weeks",
      "First Monday of January",
    ])
  })
})
