/**
 * Fills a message's placeholders, as gt's English messages do: `{name}`, and
 * ICU plurals (`{count, plural, one {…} other {…}}`, with `#` for the count).
 * Keys starting with `$` are hints.
 */
export function interpolate(
  text: string,
  values: Record<string, unknown> = {}
): string {
  return fillPlaceholders(fillPlurals(text, values), values)
}

function fillPlaceholders(text: string, values: Record<string, unknown>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match
  )
}

function fillPlurals(text: string, values: Record<string, unknown>): string {
  const plural = /\{(\w+),\s*plural,/.exec(text)
  if (!plural) return text
  const end = closingBrace(text, plural.index)
  const key = plural[1] ?? ""
  if (end === -1 || !(key in values)) return text
  const options = parsePluralOptions(
    text.slice(plural.index + plural[0].length, end)
  )
  const count = Number(values[key])
  const chosen =
    options.get(`=${count}`) ??
    (count === 1 ? options.get("one") : undefined) ??
    options.get("other") ??
    ""
  const filled = fillPlurals(chosen, values).replaceAll("#", String(count))
  return (
    text.slice(0, plural.index) +
    filled +
    fillPlurals(text.slice(end + 1), values)
  )
}

function parsePluralOptions(body: string) {
  const options = new Map<string, string>()
  const option = /\s*(=?\w+)\s*\{/g
  let match: RegExpExecArray | null
  while ((match = option.exec(body))) {
    const open = match.index + match[0].length - 1
    const close = closingBrace(body, open)
    if (close === -1) break
    options.set(match[1] ?? "", body.slice(open + 1, close))
    option.lastIndex = close + 1
  }
  return options
}

function closingBrace(text: string, open: number) {
  let depth = 0
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === "{") depth += 1
    if (text[index] === "}") depth -= 1
    if (depth === 0) return index
  }
  return -1
}
