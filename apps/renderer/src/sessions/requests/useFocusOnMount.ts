import { type RefObject, useEffect } from "react"
import { focusFirstControl } from "./focusFirstControl"
import { isTyping } from "./isTyping"

/**
 * Puts the cursor on a card's first control when it appears, so it can be
 * answered from the keyboard. Leaves it alone if the user is mid-sentence.
 */
export function useFocusOnMount(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!isTyping()) focusFirstControl(ref.current)
  }, [ref])
}
