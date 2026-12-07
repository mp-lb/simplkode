import { MAX_PINNED_TAGS } from "@mp-lb/simplkode-app"

/** Whether another tag can be pinned. */
export const canPinAnother = (pinned: ReadonlyArray<string>) =>
  pinned.length < MAX_PINNED_TAGS

/** The pinned tags with `tag` pinned last, or taken out if it was pinned. */
export function togglePinnedTag(
  pinned: ReadonlyArray<string>,
  tag: string
): ReadonlyArray<string> {
  if (pinned.includes(tag)) return pinned.filter((other) => other !== tag)

  return canPinAnother(pinned) ? [...pinned, tag] : pinned
}

/** The pinned tags with `tag` dropped before or after `target`. */
export function movePinnedTag(
  pinned: ReadonlyArray<string>,
  tag: string,
  target: string,
  edge: "before" | "after"
): ReadonlyArray<string> {
  const rest = pinned.filter((other) => other !== tag)
  const index = rest.indexOf(target)
  if (tag === target || index === -1 || !pinned.includes(tag)) return pinned
  const at = edge === "before" ? index : index + 1

  return [...rest.slice(0, at), tag, ...rest.slice(at)]
}
