const units = ["", "K", "M", "B", "T"]

/** A token count, short, such as `950`, `4.2K` or `31M`. */
export function formatTokens(tokens: number): string {
  let value = tokens
  let unit = 0

  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }

  const digits = unit === 0 || value >= 10 ? 0 : 1
  return `${value.toFixed(digits)}${units[unit]}`
}
