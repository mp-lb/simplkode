import type { ModelOption } from "./ModelOption"

/** Options whose title or description contains the query (case-insensitive). */
export function filterModelOptions(
  options: ReadonlyArray<ModelOption>,
  query: string
) {
  const needle = query.trim().toLowerCase()

  if (!needle) return [...options]

  return options.filter((option) =>
    [option.title, option.description].some((text) =>
      text.toLowerCase().includes(needle)
    )
  )
}
