import { useLayoutEffect, useRef } from "react"
import { type Options, useHotkeys } from "react-hotkeys-hook"
import { type ShortcutId, shortcuts } from "./shortcuts"

/**
 * Runs `callback` on a shortcut. Shortcuts that work anywhere (and the
 * chat's) fire even while typing; the sidebar's fire only while the element
 * given the returned ref, or something in it, has focus.
 */
export function useShortcut<T extends HTMLElement>(
  id: ShortcutId,
  callback: () => void,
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
    () => latest.current(),
    {
      preventDefault: true,
      enableOnFormTags: shortcut.area !== "sidebar",
      ...options,
    },
    []
  )
}
