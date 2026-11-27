const summaryKeys = [
  "description",
  "command",
  "file_path",
  "path",
  "pattern",
  "url",
  "query",
  "prompt",
]

/** A one-line hint of what a tool call is doing, from common input fields. */
export const summarizeToolInput = (input: unknown): string => {
  if (typeof input !== "object" || input === null) return ""
  const record = input as Record<string, unknown>

  for (const key of summaryKeys) {
    const value = record[key]
    if (typeof value === "string" && value.trim())
      return value.trim().split("\n")[0] ?? ""
  }

  return ""
}
