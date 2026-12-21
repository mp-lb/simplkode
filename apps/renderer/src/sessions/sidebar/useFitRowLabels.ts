import { useLayoutEffect, useRef, useState } from "react"
import { fitChips } from "./fitChips"

/** Measure the ordered prefix that fits, reserving the exact width of its +N. */
export function useFitRowLabels(count: number, order: string) {
  const containerRef = useRef<HTMLSpanElement | null>(null)
  const measurementRef = useRef<HTMLSpanElement | null>(null)
  const [shown, setShown] = useState(count)

  // Reordering can change which prefix fits without changing total width.
  useLayoutEffect(() => {
    const container = containerRef.current
    const measurement = measurementRef.current
    if (!container || !measurement) return

    const measure = () => {
      const availableWidth = container.getBoundingClientRect().width
      if (availableWidth <= 0) return

      const widths = Array.from(
        measurement.children,
        (item) => item.getBoundingClientRect().width
      )

      const fitted = fitChips({
        availableWidth,
        chipWidths: widths.slice(0, count),
        required: new Set(),
        overflowWidths: widths.slice(count),
        gap: Number.parseFloat(getComputedStyle(container).columnGap) || 0,
      })

      setShown(fitted.shown.length)
    }

    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(measurement)
    return () => observer.disconnect()
  }, [count, order])

  return { containerRef, measurementRef, shown }
}
