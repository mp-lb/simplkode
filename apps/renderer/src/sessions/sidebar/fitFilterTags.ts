export type FitFilterTagsInput = {
  readonly availableWidth: number
  readonly chipWidths: ReadonlyArray<number>
  /** Indices of picked tags (included or excluded) that must never be hidden. */
  readonly required: ReadonlySet<number>
  /** Width of the `+N` trigger for N = 1..total (index N - 1 is `+N`). */
  readonly overflowWidths: ReadonlyArray<number>
  readonly gap: number
}

export type FittedFilterTags = {
  /** Indices of tags shown inline, in their original order. */
  readonly shown: ReadonlyArray<number>
  /** Indices of tags moved into the overflow menu, in their original order. */
  readonly overflow: ReadonlyArray<number>
  /** Whether the required tags (plus any overflow trigger) exceed one line and must wrap. */
  readonly wraps: boolean
}

/**
 * Picks which tag chips fit on one line without hiding any `required` (picked)
 * tag. When all tags fit, none overflow. Otherwise, required tags stay visible
 * and the remaining space on that line fills with optional tags in order,
 * leaving room for the matching `+N` trigger. Only when the required tags
 * themselves exceed the line does the strip wrap (`wraps: true`).
 */
export function fitFilterTags({
  availableWidth,
  chipWidths,
  required,
  overflowWidths,
  gap,
}: FitFilterTagsInput): FittedFilterTags {
  const total = chipWidths.length
  if (total === 0) return { shown: [], overflow: [], wraps: false }

  const allWidth =
    chipWidths.reduce((sum, width) => sum + width, 0) +
    Math.max(0, total - 1) * gap

  if (allWidth <= availableWidth) {
    return {
      shown: chipWidths.map((_, index) => index),
      overflow: [],
      wraps: false,
    }
  }

  const optional: number[] = []
  let requiredSum = 0
  let requiredCount = 0

  for (let index = 0; index < total; index++) {
    if (required.has(index)) {
      requiredSum += chipWidths[index]!
      requiredCount++
    } else {
      optional.push(index)
    }
  }

  if (optional.length === 0) {
    return {
      shown: chipWidths.map((_, index) => index),
      overflow: [],
      wraps: true,
    }
  }

  const optionalPrefix = [0]

  for (const index of optional) {
    optionalPrefix.push(optionalPrefix.at(-1)! + chipWidths[index]!)
  }

  for (let kept = optional.length - 1; kept >= 0; kept--) {
    const shownCount = requiredCount + kept
    const hiddenCount = optional.length - kept

    const chipsWidth =
      shownCount > 0
        ? requiredSum + optionalPrefix[kept]! + (shownCount - 1) * gap
        : 0

    const indicatorWidth = overflowWidths[hiddenCount - 1] ?? 0
    const totalWidth = chipsWidth + (shownCount > 0 ? gap : 0) + indicatorWidth

    if (totalWidth <= availableWidth) {
      return partition(total, required, optional.slice(0, kept), false)
    }
  }

  return partition(total, required, [], requiredCount > 0)
}

function partition(
  total: number,
  required: ReadonlySet<number>,
  keptOptional: ReadonlyArray<number>,
  wraps: boolean
): FittedFilterTags {
  const shownSet = new Set(keptOptional)
  const shown: number[] = []
  const overflow: number[] = []

  for (let index = 0; index < total; index++) {
    if (required.has(index) || shownSet.has(index)) shown.push(index)
    else overflow.push(index)
  }

  return { shown, overflow, wraps }
}
