import { useEffect, useLayoutEffect, useRef } from "react"

const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"])

/**
 * While `active`, Enter confirms and Escape cancels; any other key, or a
 * click outside `[data-archive-confirm]`, cancels and then does what it
 * normally does.
 */
export function useArchiveConfirm(
  active: boolean,
  onConfirm: () => void,
  onCancel: () => void
) {
  const latest = useRef({ onConfirm, onCancel })
  useLayoutEffect(() => {
    latest.current = { onConfirm, onCancel }
  })

  useEffect(() => {
    if (!active) return

    // Capturing, so these run before the sidebar's own shortcuts.
    const onKeyDown = (event: KeyboardEvent) => {
      if (MODIFIERS.has(event.key)) return

      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (event.key === "Enter") latest.current.onConfirm()
        else latest.current.onCancel()

        return
      }

      latest.current.onCancel()
    }

    const onPointerDown = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-archive-confirm]")
      )
        latest.current.onCancel()
    }

    document.addEventListener("keydown", onKeyDown, true)
    document.addEventListener("pointerdown", onPointerDown, true)

    return () => {
      document.removeEventListener("keydown", onKeyDown, true)
      document.removeEventListener("pointerdown", onPointerDown, true)
    }
  }, [active])
}
