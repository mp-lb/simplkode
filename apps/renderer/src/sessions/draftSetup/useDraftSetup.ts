import type { DraftContent } from "@mp-lb/simplkode-app"
import { useEffect, useRef, useState } from "react"
import { applyOrganization } from "./applyOrganization"
import { clearOrganized } from "./clearOrganized"
import { organizerPicks } from "./organizerPicks"
import type { DraftSetup } from "./DraftSetup"
import { sameSetup } from "./sameSetup"
import { toOrganizerRequest } from "./toOrganizerRequest"
import { useDraftOrganizer } from "./useDraftOrganizer"

/**
 * A new chat's setup (label, tags, repos, worktrees, model, notes) and its
 * organizer. Each change is saved to the draft. The organizer runs as
 * `text` changes (and when the user sets a field, which it's told about),
 * filling in the fields the user hasn't set, and seeing its own last picks
 * so it tweaks them; with no text, its picks are cleared. It doesn't run while `locked` (the draft is being kicked off),
 * nor for a setup it doesn't `organize` (a quick chat), whose picks are
 * cleared too.
 */
export function useDraftSetup({
  initial,
  text,
  locked,
  organize,
  save,
}: {
  initial: DraftSetup
  text: string
  locked: boolean
  organize: (setup: DraftSetup) => boolean
  save: (change: Partial<DraftContent>) => void
}) {
  const [setup, setSetup] = useState(initial)
  const current = useRef(setup)
  const saveRef = useRef(save)

  useEffect(() => {
    saveRef.current = save
  })

  const change = (next: (setup: DraftSetup) => DraftSetup) => {
    const updated = next(current.current)
    if (sameSetup(updated, current.current)) return

    current.current = updated
    setSetup(updated)
    saveRef.current({
      title: updated.label,
      tags: updated.tags,
      repoIds: updated.repoIds,
      worktrees: updated.worktrees,
      model: updated.model,
      notes: updated.notes,
      userSet: updated.userSet,
    })
  }

  const organizer = useDraftOrganizer(
    (picks) => change((setup) => applyOrganization(setup, picks)),
    () => organizerPicks(current.current)
  )

  const request = organize(setup) ? toOrganizerRequest(setup, text) : null
  const requestKey = JSON.stringify(request)

  useEffect(() => {
    if (locked) return
    organizer.update(request)
    if (request === null) change(clearOrganized)
    // The request is followed by its key; `organizer` and `change` are stable enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, locked])

  return {
    setup,
    /** The setup as it is now, even mid-event, after an await. */
    current: () => current.current,
    change,
    organizer,
  }
}
