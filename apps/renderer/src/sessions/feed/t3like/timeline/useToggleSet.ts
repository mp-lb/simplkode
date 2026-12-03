import { useState } from "react"

const empty: ReadonlySet<never> = new Set()

/**
 * A set of open disclosures and a toggle for one, cleared when `identity`
 * (the session) changes.
 */
export function useToggleSet<T>(
  identity: string
): [ReadonlySet<T>, (value: T) => void] {
  const [state, setState] = useState<{
    identity: string
    values: ReadonlySet<T>
  }>({ identity, values: empty })
  const values = state.identity === identity ? state.values : empty

  const toggle = (value: T) =>
    setState((current) => {
      const next = new Set(
        current.identity === identity ? current.values : empty
      )
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return { identity, values: next }
    })

  return [values, toggle]
}
