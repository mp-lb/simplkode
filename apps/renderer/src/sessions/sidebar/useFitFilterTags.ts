import { useLayoutEffect, useRef, useState } from "react"
import { fitChips } from "./fitChips"

type FitState = {
  readonly shown: ReadonlyArray<string>
  readonly wraps: boolean
}

const sameFit = (a: FitState | null, b: FitState) =>
  a !== null &&
  a.wraps === b.wraps &&
  a.shown.length === b.shown.length &&
  a.shown.every((tag, index) => tag === b.shown[index])

/**
 * Measures the hidden full-width strip of filter chips and `+N` triggers
 * before paint and on resize, returning which tags fit on one line without
 * ever hiding picked (`included` or `excluded`) tags.
 */
export function useFitFilterTags({
  tags,
  counts,
  pinned,
  repos,
  included,
  excluded,
  showClear,
}: {
  tags: ReadonlyArray<string>
  counts: ReadonlyMap<string, number>
  pinned: ReadonlyArray<string>
  repos: ReadonlySet<string>
  included: ReadonlyArray<string>
  excluded: ReadonlyArray<string>
  showClear: boolean
}) {
  const clearRef = useRef<HTMLButtonElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const measurementRef = useRef<HTMLDivElement | null>(null)
  const [fit, setFit] = useState<FitState | null>(null)

  useLayoutEffect(() => {
    const container = containerRef.current
    const measurement = measurementRef.current
    if (!container || !measurement) return

    const clear = clearRef.current
    const requiredSet = new Set([...included, ...excluded])

    const measure = () => {
      const width = container.getBoundingClientRect().width
      if (width <= 0) return

      const count = tags.length
      const items = Array.from(measurement.children) as HTMLElement[]

      const chipWidths = items
        .slice(0, count)
        .map((item) => item.getBoundingClientRect().width)

      const overflowWidths = items
        .slice(count, count * 2)
        .map((item) => item.getBoundingClientRect().width)

      const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0

      const required = new Set<number>()
      tags.forEach((tag, index) => {
        if (requiredSet.has(tag)) required.add(index)
      })

      const result = fitChips({
        availableWidth:
          width - (clear ? clear.getBoundingClientRect().width + gap : 0),
        chipWidths,
        required,
        overflowWidths,
        gap,
      })

      const next: FitState = {
        shown: result.shown.map((index) => tags[index]!),
        wraps: result.wraps,
      }

      setFit((current) => (sameFit(current, next) ? current : next))
    }

    measure()

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null

    observer?.observe(container)
    if (clear) observer?.observe(clear)
    for (const item of measurement.children) observer?.observe(item)
    window.addEventListener("resize", measure)

    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [tags, counts, pinned, repos, included, excluded, showClear])

  const requiredSet = new Set([...included, ...excluded])
  const shownSet = fit ? new Set(fit.shown) : null

  const shownTags = shownSet
    ? tags.filter((tag) => shownSet.has(tag) || requiredSet.has(tag))
    : tags

  const overflowTags = shownSet
    ? tags.filter((tag) => !shownSet.has(tag) && !requiredSet.has(tag))
    : []

  return {
    clearRef,
    containerRef,
    measurementRef,
    shownTags,
    overflowTags,
    wraps: fit?.wraps ?? false,
  }
}
