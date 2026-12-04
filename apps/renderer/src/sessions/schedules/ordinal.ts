const rules = new Intl.PluralRules("en", { type: "ordinal" })

const suffixes: Record<string, string> = {
  one: "st",
  two: "nd",
  few: "rd",
  other: "th",
}

/** A day of the month as an ordinal: 1st, 2nd, 23rd, 31st. */
export function ordinal(day: number): string {
  return `${day}${suffixes[rules.select(day)] ?? "th"}`
}
