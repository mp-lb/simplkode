/**
 * The JSON value a model replied with as plain text: the whole reply, or
 * the object or array inside a code fence or surrounding words. Undefined
 * when there's none.
 */
export function parseJsonReply(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?\s*/u, "")
    .replace(/\s*```$/u, "");
  const candidates = [
    trimmed,
    trimmed.slice(trimmed.indexOf("{"), trimmed.lastIndexOf("}") + 1),
    trimmed.slice(trimmed.indexOf("["), trimmed.lastIndexOf("]") + 1),
  ];
  for (const candidate of candidates) {
    if (candidate === "") continue;
    try {
      return JSON.parse(candidate);
    } catch {
      // Try the next.
    }
  }
  return undefined;
}
