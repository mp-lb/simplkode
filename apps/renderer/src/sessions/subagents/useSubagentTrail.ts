import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useState } from "react"
import { openInTrail } from "./subagentTrail"

/**
 * The open session and the trail of subagents open beside it. Choosing
 * another session closes them.
 */
export function useSubagentTrail() {
  const [selectedId, setSelectedId] = useState<SessionId | null>(null)
  const [trail, setTrail] = useState<ReadonlyArray<SessionId>>([])

  return {
    selectedId,
    trail,
    select: (id: SessionId | null) => {
      setSelectedId(id)
      setTrail([])
    },
    open: (from: number, id: SessionId) =>
      setTrail((current) => openInTrail(current, from, id)),
    back: () => setTrail((current) => current.slice(0, -1)),
    close: () => setTrail([]),
  }
}
