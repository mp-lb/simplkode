import { useSetAtom, useStore } from "jotai"
import { useEffect } from "react"
import { useShortcut } from "../shortcuts/useShortcut"
import { redoAtom } from "./redoAtom"
import { textFieldKeepsKey } from "./textFieldKeepsKey"
import { typingClock } from "./typingClock"
import { undoAtom } from "./undoAtom"
import { undoStackAtom } from "./undoStackAtom"

/**
 * Mod+Z undoes and mod+shift+Z redoes. In a text field (say, the message box
 * that takes the cursor after archiving a chat), they go to the app until the
 * user types there, then undo and redo the typing.
 */
export function useUndoShortcuts() {
  const store = useStore()
  const undo = useSetAtom(undoAtom)
  const redo = useSetAtom(redoAtom)

  useEffect(() => typingClock.start(), [])

  const keepsKey = (event: KeyboardEvent, side: "past" | "future") => {
    const stack = store.get(undoStackAtom)

    return textFieldKeepsKey(
      event,
      stack[side].length > 0,
      stack.changedAt,
      typingClock.lastTypedAt()
    )
  }

  useShortcut("undo", () => undo(), {
    ignoreEventWhen: (event) => keepsKey(event, "past"),
  })

  useShortcut("redo", () => redo(), {
    ignoreEventWhen: (event) => keepsKey(event, "future"),
  })
}
