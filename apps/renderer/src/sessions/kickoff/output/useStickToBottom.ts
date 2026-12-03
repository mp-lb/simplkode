import { useLayoutEffect, useRef } from "react"

// Within this many pixels of the end counts as at the end.
const SLACK = 24

/**
 * Keeps a scrolling box at its end as `content` grows, like a terminal,
 * unless the user has scrolled up to read.
 */
export function useStickToBottom<T extends HTMLElement>(content: unknown) {
  const box = useRef<T | null>(null)
  const atEnd = useRef(true)

  useLayoutEffect(() => {
    const element = box.current
    if (element && atEnd.current) element.scrollTop = element.scrollHeight
  }, [content])

  const onScroll = () => {
    const element = box.current
    if (!element) return
    atEnd.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < SLACK
  }

  return { box, onScroll }
}
