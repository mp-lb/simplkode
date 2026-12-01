import { useLayoutEffect, useRef } from "react"
import { type Options, useHotkeys } from "react-hotkeys-hook"
import { type ShortcutId, shortcuts } from "./shortcuts"

/**
 * Runs `callback` on a shortcut, even while typing (every shortcut takes a
 * modifier). Narrow where one fires with `options`, such as `ignoreEventWhen`,
 * or by giving the returned ref to an element so it fires only while focus
 * is inside it.
 */
export function useShortcut<T extends HTMLElement>(
  id: ShortcutId,
  callback: (event: KeyboardEvent) => void,
  options: Options = {}
) {
  const shortcut = shortcuts[id]
  // The latest callback runs, without registering the keys again.
  const latest = useRef(callback)
  useLayoutEffect(() => {
    latest.current = callback
  })

  return useHotkeys<T>(
    shortcut.keys,
    (event) => latest.current(event),
    {
      preventDefault: true,
      // Every shortcut takes a modifier, so it can work while typing.
      enableOnFormTags: true,
      ...options,
    },
    []
  )
}
