import type { ScrollIntent } from "./ScrollIntent"

const UP_KEYS = new Set(["PageUp", "Home", "ArrowUp"])
const DOWN_KEYS = new Set(["PageDown", "End", "ArrowDown", " "])
// How long after input a scroll still counts as the person's, in ms.
const WINDOW = 250

/**
 * Listens for the person trying to move a scroll area: wheel, touch, keys
 * and pointer drags (which covers the scrollbar). Scrolls with no input
 * before them are the app's own.
 */
export function watchScrollIntent(root: HTMLElement) {
  let last: { intent: ScrollIntent; at: number } = { intent: null, at: 0 }
  let pointerDown = false

  const note = (intent: ScrollIntent) => {
    last = { intent, at: performance.now() }
  }

  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) note(event.deltaY < 0 ? "up" : "down")
  }

  const onTouchMove = () => note("unknown")

  const onPointerDown = () => {
    pointerDown = true
  }

  const onPointerUp = () => {
    pointerDown = false
  }

  // Keys count inside the area, and on the page when nothing has focus.
  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target
    if (
      !(target instanceof Node) ||
      (!root.contains(target) && target !== document.body)
    )
      return
    if (UP_KEYS.has(event.key)) note("up")
    else if (DOWN_KEYS.has(event.key)) note("down")
  }

  root.addEventListener("wheel", onWheel, { passive: true })
  root.addEventListener("touchmove", onTouchMove, { passive: true })
  root.addEventListener("pointerdown", onPointerDown)
  window.addEventListener("pointerup", onPointerUp)
  window.addEventListener("pointercancel", onPointerUp)
  document.addEventListener("keydown", onKeyDown)

  return {
    current: (): ScrollIntent =>
      pointerDown
        ? "unknown"
        : performance.now() - last.at <= WINDOW
          ? last.intent
          : null,
    dispose: () => {
      root.removeEventListener("wheel", onWheel)
      root.removeEventListener("touchmove", onTouchMove)
      root.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
      document.removeEventListener("keydown", onKeyDown)
    },
  }
}
