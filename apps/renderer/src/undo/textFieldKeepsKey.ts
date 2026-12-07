import { isTextField } from "./isTextField"

/**
 * Whether mod+z (or mod+shift+z) belongs to the text field it's pressed in
 * rather than the app's undo stack: the stack has nothing to take, or the
 * user typed since it last changed. Outside text fields, the app has it.
 */
export function textFieldKeepsKey(
  event: KeyboardEvent,
  stackHasEvent: boolean,
  stackChangedAt: number,
  lastTypedAt: number
) {
  if (!isTextField(event.target)) return false

  return !stackHasEvent || lastTypedAt > stackChangedAt
}
