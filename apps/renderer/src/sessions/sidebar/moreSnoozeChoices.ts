import { morningChoices } from "./morningChoices"
import { snoozeChoices } from "./snoozeChoices"

type DatedChoice = { readonly label: string; readonly until: Date }

/** How much further or nearer than a named morning a length must end to be kept. */
const MIN_RATIO = 1.25

/**
 * The "More" submenu's choices from `now`, soonest first: the fixed lengths
 * and the coming mornings together. A length that ends close to a named
 * morning is left out, so "5 days" doesn't sit beside "Thursday morning".
 */
export function moreSnoozeChoices(now: Date): ReadonlyArray<DatedChoice> {
  const named = morningChoices(now)
  const fromNow = (at: Date) => at.getTime() - now.getTime()

  const isClose = (at: Date) =>
    named.some((c) => {
      const [a, b] = [fromNow(at), fromNow(c.until)]
      return Math.max(a, b) < Math.min(a, b) * MIN_RATIO
    })

  const lengths = snoozeChoices.lengths
    .map((c) => ({ label: c.label, until: c.until(now) }))
    .filter((c) => !isClose(c.until))

  return [...lengths, ...named].sort(
    (a, b) => fromNow(a.until) - fromNow(b.until)
  )
}
