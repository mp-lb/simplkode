import { describe, expect, it } from "vitest"
import { describeSchedule } from "./describeSchedule"

describe("describeSchedule", () => {
  it("says an interval", () => {
    expect(describeSchedule({ type: "interval", every: 1, unit: "days" })).toBe(
      "Every day"
    )

    expect(
      describeSchedule({ type: "interval", every: 24, unit: "hours" })
    ).toBe("Every 24 hours")
  })

  it("lists weekdays Monday first", () => {
    expect(
      describeSchedule({ type: "weekly", days: [0, 5, 1], time: "09:00" })
    ).toMatch(/^Mondays, Fridays and Sundays at /)
  })

  it("says every day when every weekday is picked", () => {
    expect(
      describeSchedule({
        type: "weekly",
        days: [0, 1, 2, 3, 4, 5, 6],
        time: "09:00",
      })
    ).toMatch(/^Every day at /)
  })

  it("says the day of the month", () => {
    expect(
      describeSchedule({ type: "monthly", day: 22, time: "09:00" })
    ).toMatch(/^The 22nd of every month at /)
  })
})
