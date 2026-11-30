import { useState } from "react"
import type { TagFilter } from "./tagFilter"

const STORAGE_KEY = "simplcode.sidebar.tagFilter"

type Saved = TagFilter & { readonly open: boolean }

const DEFAULT: Saved = { mode: "any", tags: [], open: false }

function read(): Saved {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return { ...DEFAULT, ...(JSON.parse(saved) as Partial<Saved>) }
  } catch {
    // Storage can be unavailable; start with no filter.
  }

  return DEFAULT
}

/** The sidebar's tag filter and whether its section is open, remembered on this machine. */
export function useTagFilter() {
  const [state, setState] = useState(read)

  const update = (change: (current: Saved) => Saved) =>
    setState((current) => {
      const next = change(current)

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Not remembered; it still applies for now.
      }

      return next
    })

  return {
    filter: { mode: state.mode, tags: state.tags } satisfies TagFilter,
    open: state.open,
    toggleOpen: () =>
      update((current) => ({ ...current, open: !current.open })),
    setMode: (mode: TagFilter["mode"]) =>
      update((current) => ({ ...current, mode })),
    toggleTag: (tag: string) =>
      update((current) => ({
        ...current,
        tags: current.tags.includes(tag)
          ? current.tags.filter((other) => other !== tag)
          : [...current.tags, tag],
      })),
    clear: () => update((current) => ({ ...current, tags: [] })),
  }
}
