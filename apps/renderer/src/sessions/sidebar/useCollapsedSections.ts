import { useState } from "react"
import type { SectionId } from "./SectionId"

const STORAGE_KEY = "simplcode.sidebar.collapsed"

// Settled sessions are out of the way until asked for.
const DEFAULT_COLLAPSED: ReadonlyArray<SectionId> = ["settled"]

function read(): ReadonlySet<SectionId> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return new Set(JSON.parse(saved) as SectionId[])
  } catch {
    // Storage can be unavailable; fall back to the defaults.
  }

  return new Set(DEFAULT_COLLAPSED)
}

/** Which sidebar sections are collapsed, remembered on this machine. */
export function useCollapsedSections() {
  const [collapsed, setCollapsed] = useState(read)

  const toggle = (section: SectionId) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(section)) next.add(section)

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      } catch {
        // Not remembered; it still toggles for now.
      }

      return next
    })

  return { collapsed, toggle }
}
