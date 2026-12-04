import { describe, expect, it } from "vitest"
import { nextOccurrence } from "./nextOccurrence"

// Local times: the schedule works on the local clock.
const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min)

describe("nextOccurrence", () => {
  it("counts an interval from the time given", () => {
    const schedule = { type: "interval", every: 24, unit: "hours" } as const
    expect(nextOccurrence(schedule, at(2026, 12, 5, 10))).toEqual(
      at(2026, 12, 6, 10)
    )

    expect(
      nextOccurrence(
        { type: "interval", every: 2, unit: "days" },
        at(2026, 12, 5, 10)
      )
    ).toEqual(at(2026, 12, 7, 10))
  })

  it("finds the next picked weekday at the time", () => {
    // 2026-12-05 is a Saturday.
    const mondays = { type: "weekly", days: [1], time: "09:00" } as const
    expect(nextOccurrence(mondays, at(2026, 12, 5, 12))).toEqual(
      at(2026, 12, 7, 9)
    )
  })

  it("takes today when its time is still ahead, and a week on when it's past", () => {
    const saturdays = { type: "weekly", days: [6], time: "09:00" } as const
    expect(nextOccurrence(saturdays, at(2026, 12, 5, 8))).toEqual(
      at(2026, 12, 5, 9)
    )

    expect(nextOccurrence(saturdays, at(2026, 12, 5, 9))).toEqual(
      at(2026, 12, 12, 9)
    )
  })

  it("picks the soonest of several weekdays", () => {
    const weekdays = {
      type: "weekly",
      days: [1, 3, 5],
      time: "17:30",
    } as const

    expect(nextOccurrence(weekdays, at(2026, 12, 7, 18))).toEqual(
      at(2026, 12, 9, 17, 30)
    )
  })

  it("finds the day of the month, this month or next", () => {
    const fifteenth = { type: "monthly", day: 15, time: "09:00" } as const
    expect(nextOccurrence(fifteenth, at(2026, 12, 5))).toEqual(
      at(2026, 12, 15, 9)
    )

    expect(nextOccurrence(fifteenth, at(2026, 12, 20))).toEqual(
      at(2027, 1, 15, 9)
    )
  })

  it("falls on a short month's last day", () => {
    const thirtyFirst = { type: "monthly", day: 31, time: "09:00" } as const
    expect(nextOccurrence(thirtyFirst, at(2027, 2, 1))).toEqual(
      at(2027, 2, 28, 9)
    )

    expect(nextOccurrence(thirtyFirst, at(2027, 2, 28, 10))).toEqual(
      at(2027, 3, 31, 9)
    )
  })
})
