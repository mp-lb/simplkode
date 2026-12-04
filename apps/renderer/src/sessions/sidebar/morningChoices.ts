import { morningAfter } from "./morningAfter"

const MONDAY = 1
const THURSDAY = 4

/** A snooze choice that ends on a coming morning, worked out from today. */
type MorningChoice = {
  readonly label: string
  readonly until: Date
}

/** Days from `now` until the next `weekday` (0 is Sunday), a week when it's today. */
const daysUntil = (now: Date, weekday: number) =>
  (weekday - now.getDay() + 7) % 7 || 7

/** 9:00 on the first Monday of the month after `now`'s. */
const firstMondayNextMonth = (now: Date) => {
  const first = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const offset = (MONDAY - first.getDay() + 7) % 7
  return morningAfter(first, offset)
}

/**
 * Snooze choices that follow the week rather than a fixed length: Thursday,
 * Monday and the first Monday of next month, all at 9:00. A choice that
 * names a day always means its morning, so the label doesn't say so.
 * A choice is left out when it would only be tomorrow morning, or the same
 * morning as another choice.
 */
export function morningChoices(now: Date): ReadonlyArray<MorningChoice> {
  const choices: MorningChoice[] = []

  const thursday = daysUntil(now, THURSDAY)
  if (thursday >= 2 && thursday < 7)
    choices.push({
      label: "Thursday",
      until: morningAfter(now, thursday),
    })

  const monday = daysUntil(now, MONDAY)
  if (monday >= 2)
    choices.push({
      label: monday === 7 ? "Next Monday" : "Monday",
      until: morningAfter(now, monday),
    })

  const nextMonth = firstMondayNextMonth(now)
  if (!choices.some((c) => c.until.getTime() === nextMonth.getTime()))
    choices.push({
      label: `First Monday of ${nextMonth.toLocaleDateString(undefined, { month: "long" })}`,
      until: nextMonth,
    })

  return choices.sort((a, b) => a.until.getTime() - b.until.getTime())
}
