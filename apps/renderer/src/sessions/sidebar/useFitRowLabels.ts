import { useLayoutEffect, useRef, useState } from "react"
import { fitChips } from "./fitChips"

/**
 * Measures a sidebar row's hidden strip of labels and `+N` markers before
 * paint and on resize, returning how many of its `count` labels fit on the
 * row's one line, by index (all of them until measured). The last
 * `requiredCount` always show. A measurement only counts for the labels it
 * measured: when a label comes or goes, every index shows until the next
 * measurement, so a stale index never points past the end.
 */
export function useFitRowLabels(count: number, requiredCount = 0) {
  const containerRef = useRef<HTMLSpanElement | null>(null)
  const measurementRef = useRef<HTMLSpanElement | null>(null)

  const [fit, setFit] = useState<{
    readonly count: number
    readonly requiredCount: number
    readonly shown: ReadonlyArray<number>
  } | null>(null)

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

      const fitted = fitChips({
        availableWidth,
        chipWidths: widths.slice(0, count),
        required: new Set(
          Array.from({ length: requiredCount }, (_, index) => count - 1 - index)
        ),
        overflowWidths: widths.slice(count, count * 2),
        gap: Number.parseFloat(getComputedStyle(container).columnGap) || 0,
      })

      setFit({ count, requiredCount, shown: fitted.shown })
    }

    measure()

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null

    observer?.observe(container)
    observer?.observe(measurement)

    return () => observer?.disconnect()
  }, [count, requiredCount])

  const measured =
    fit !== null && fit.count === count && fit.requiredCount === requiredCount

  return {
    containerRef,
    measurementRef,
    shown: measured
      ? fit.shown
      : Array.from({ length: count }, (_, index) => index),
  }
}
