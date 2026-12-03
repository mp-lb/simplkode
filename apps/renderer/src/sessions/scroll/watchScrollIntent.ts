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
  let last: { intent: ScrollIntent; source: string; at: number } = {
    intent: null,
    source: "",
    at: 0,
  }
  let pointerDown = false

  const note = (intent: ScrollIntent, source: string) => {
    last = { intent, source, at: performance.now() }
  }

  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey)
      note(event.deltaY < 0 ? "up" : "down", `wheel (deltaY ${event.deltaY})`)
  }

  const onTouchMove = () => note("unknown", "touch")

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
    if (UP_KEYS.has(event.key)) note("up", `key ${event.key}`)
    else if (DOWN_KEYS.has(event.key)) note("down", `key ${event.key}`)
  }

  root.addEventListener("wheel", onWheel, { passive: true })
  root.addEventListener("touchmove", onTouchMove, { passive: true })
  root.addEventListener("pointerdown", onPointerDown)
  window.addEventListener("pointerup", onPointerUp)
  window.addEventListener("pointercancel", onPointerUp)
  document.addEventListener("keydown", onKeyDown)

  const recent = () => performance.now() - last.at <= WINDOW

  return {
    current: (): ScrollIntent =>
      pointerDown ? "unknown" : recent() ? last.intent : null,
    /** What the person just did, in words, for the scroll debug overlay. */
    source: (): string | null =>
      pointerDown ? "pointer held" : recent() ? last.source : null,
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
