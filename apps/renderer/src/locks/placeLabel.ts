/** A place in a queue, as people say it: "next", "2nd in line", and so on. */
export function placeLabel(place: number): string {
  if (place === 1) return "next"
  const teen = place % 100 >= 11 && place % 100 <= 13

  const suffix = teen
    ? "th"
    : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[place % 10] ??
      "th")

  return `${place}${suffix} in line`
}
