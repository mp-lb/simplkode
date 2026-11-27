import { useEffect, useRef } from "react"

const threshold = 80

/**
 * Keeps a scroll container pinned to the bottom as content grows, unless the
 * person has scrolled up to read.
 */
export const useStickToBottom = <T extends HTMLElement>(content: unknown) => {
  const ref = useRef<T>(null)
  const pinned = useRef(true)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const onScroll = () => {
      pinned.current =
        element.scrollHeight - element.scrollTop - element.clientHeight <
        threshold
    }

    element.addEventListener("scroll", onScroll)
    return () => element.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const element = ref.current
    if (element && pinned.current) element.scrollTop = element.scrollHeight
  }, [content])

  return ref
}
