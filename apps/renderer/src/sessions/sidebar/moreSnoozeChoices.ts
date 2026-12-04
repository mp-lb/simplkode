import { morningChoices } from "./morningChoices"
import { snoozeChoices } from "./snoozeChoices"

type DatedChoice = { readonly label: string; readonly until: Date }

/**
 * The "More" submenu's choices from `now`, soonest first: the fixed lengths
 * and the coming mornings together. When a length ends the same morning as
 * a named one ("5 days" on Monday morning), only the named one is kept.
 */
export function moreSnoozeChoices(now: Date): ReadonlyArray<DatedChoice> {
  const named = morningChoices(now)
  const taken = new Set(named.map((c) => c.until.getTime()))

  const lengths = snoozeChoices.lengths
    .map((c) => ({ label: c.label, until: c.until(now) }))
    .filter((c) => !taken.has(c.until.getTime()))

  return [...lengths, ...named].sort(
    (a, b) => a.until.getTime() - b.until.getTime()
  )
}
