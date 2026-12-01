/** Fills `{name}` placeholders, as gt's English messages do. Keys starting with `$` are hints. */
export function interpolate(
  text: string,
  values: Record<string, unknown> = {}
): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match
  )
}
