import { useState } from "react"
import type { SectionId } from "./SectionId"

const STORAGE_KEY = "simplkode.sidebar.sections"
/** Before archiving: the collapsed sections (settled included), as a list. */
const OLD_STORAGE_KEY = "simplkode.sidebar.collapsed"

// Archived sessions, and those cleaning up, are out of the way until asked for.
const DEFAULT_COLLAPSED: ReadonlySet<SectionId> = new Set([
  "cleanup",
  "archived",
])

/** The sections the user has opened (false) or closed (true); the rest keep their default. */
type Choices = Partial<Record<SectionId, boolean>>

function read(): Choices {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return JSON.parse(saved) as Choices

    const old = localStorage.getItem(OLD_STORAGE_KEY)

    if (old) {
      const collapsed = new Set(JSON.parse(old) as SectionId[])

      return Object.fromEntries(
        (["idle", "working", "snoozed"] as const).map((id) => [
          id,
          collapsed.has(id === "idle" ? ("active" as SectionId) : id),
        ])
      )
    }
  } catch {
    // Storage can be unavailable; fall back to the defaults.
  }

  return {}
}

/** Which sidebar sections are collapsed, remembered on this machine. */
export function useCollapsedSections() {
  const [choices, setChoices] = useState(read)

  const collapsed: ReadonlySet<SectionId> = new Set(
    (
      [
        "attention",
        "pinned",
        "drafts",
        "idle",
        "working",
        "waiting",
        "snoozed",
        "scheduled",
        "cleanup",
        "archived",
      ] as const
    ).filter((id) => choices[id] ?? DEFAULT_COLLAPSED.has(id))
  )

  const setCollapsed = (section: SectionId, value: boolean) =>
    setChoices((current) => {
      const next = { ...current, [section]: value }

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Not remembered; it still changes for now.
      }

      return next
    })

  const toggle = (section: SectionId) =>
    setCollapsed(section, !collapsed.has(section))

  return { collapsed, setCollapsed, toggle }
}
