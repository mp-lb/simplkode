import { describe, expect, it } from "vitest"
import { moreSnoozeChoices } from "./moreSnoozeChoices"

describe("moreSnoozeChoices", () => {
  it("puts named mornings among the lengths, soonest first", () => {
    // Wednesday 2 December 2026, afternoon.
    const labels = moreSnoozeChoices(new Date(2026, 11, 2, 15, 30)).map(
      (c) => c.label
    )

    expect(labels).toEqual([
      "1 hour",
      "2 hours",
      "3 hours",
      "6 hours",
      "12 hours",
      "Tomorrow",
      "2 days",
      "3 days",
      // "5 days" is Monday morning, so only the name stays.
      "Monday morning",
      "1 week",
      "2 weeks",
      "1 month",
      "First Monday of January",
    ])
  })
})
