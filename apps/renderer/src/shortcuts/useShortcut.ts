import { useLayoutEffect, useRef } from "react"
import { type Options, useHotkeys } from "react-hotkeys-hook"
import { type ShortcutId, shortcuts } from "./shortcuts"
import { useShortcutBinding } from "./useShortcutBinding"

/**
 * Runs `callback` on a shortcut, in the scheme that's on; a shortcut the
 * scheme doesn't have does nothing. Shortcuts with a modifier work even
 * while typing. Narrow where one fires with `options`, such as
 * `ignoreEventWhen`, or by giving the returned ref to an element so it
 * fires only while focus is inside it.
 */
export function useShortcut<T extends HTMLElement>(
  id: ShortcutId,
  callback: (event: KeyboardEvent) => void,
  options: Options = {}
) {
  const binding = useShortcutBinding(id)
  const whileTyping = "whileTyping" in shortcuts[id] ? false : true
  // The latest callback runs, without registering the keys again.
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })

  return useHotkeys<T>(
    binding?.keys ?? "",
    (event) => latest.current(event),
    {
      preventDefault: true,
      enableOnFormTags: whileTyping,
      ...options,
      enabled: binding === null ? false : (options.enabled ?? true),
    },
    [binding]
  )
}
