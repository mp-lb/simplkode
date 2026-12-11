export type FitChipsInput = {
  readonly availableWidth: number
  readonly chipWidths: ReadonlyArray<number>
  /** Indices of chips that must never be hidden (the filter's picked tags). */
  readonly required: ReadonlySet<number>
  /** Width of the `+N` marker for N = 1..total (index N - 1 is `+N`). */
  readonly overflowWidths: ReadonlyArray<number>
  readonly gap: number
}

export type FittedChips = {
  /** Indices of chips shown inline, in their original order. */
  readonly shown: ReadonlyArray<number>
  /** Indices of chips left out behind the `+N`, in their original order. */
  readonly overflow: ReadonlyArray<number>
  /** Whether the required chips (plus any `+N`) exceed one line and must wrap. */
  readonly wraps: boolean
}

/**
 * Picks which chips fit on one line without hiding any `required` one. When
 * all fit, none overflow. Otherwise, required chips stay visible and the
 * remaining space on that line fills with optional chips in order, leaving
 * room for the matching `+N`. Only when the required chips themselves exceed
 * the line does it wrap (`wraps: true`). Used by the tag filter and by
 * sidebar rows' labels.
 */
export function fitChips({
  availableWidth,
  chipWidths,
  required,
  overflowWidths,
  gap,
}: FitChipsInput): FittedChips {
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
): FittedChips {
  const shownSet = new Set(keptOptional)
  const shown: number[] = []
  const overflow: number[] = []

  for (let index = 0; index < total; index++) {
    if (required.has(index) || shownSet.has(index)) shown.push(index)
    else overflow.push(index)
  }

  return { shown, overflow, wraps }
}
