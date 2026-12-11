import { useLayoutEffect, useRef, useState } from "react"
import { fitChips } from "./fitChips"

/**
 * Measures a sidebar row's hidden strip of labels and `+N` markers before
 * paint and on resize, returning how many of its `count` labels fit on the
 * row's one line (all of them until measured).
 */
export function useFitRowLabels(count: number) {
  const containerRef = useRef<HTMLSpanElement | null>(null)
  const measurementRef = useRef<HTMLSpanElement | null>(null)
  const [shownCount, setShownCount] = useState<number | null>(null)

  useLayoutEffect(() => {
    const container = containerRef.current
    const measurement = measurementRef.current
    if (!container || !measurement) return

    const measure = () => {
      const availableWidth = container.getBoundingClientRect().width
      if (availableWidth <= 0) return

      const widths = Array.from(measurement.children).map(
        (item) => item.getBoundingClientRect().width
      )

      const { shown } = fitChips({
        availableWidth,
        chipWidths: widths.slice(0, count),
        required: new Set(),
        overflowWidths: widths.slice(count, count * 2),
        gap: Number.parseFloat(getComputedStyle(container).columnGap) || 0,
      })

      setShownCount(shown.length)
    }

    measure()

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null

    observer?.observe(container)
    observer?.observe(measurement)

    return () => observer?.disconnect()
  }, [count])

  return { containerRef, measurementRef, shownCount: shownCount ?? count }
}
