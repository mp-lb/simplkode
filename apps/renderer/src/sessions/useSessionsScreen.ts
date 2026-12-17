import { useProvideOpenChat } from "../palette/useProvideOpenChat"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useState } from "react"
import { useSubagentTrail } from "./subagents/useSubagentTrail"

/**
 * What the sessions screen shows: the open session and its subagents, or
 * else a new chat or a draft of one.
 */
export function useSessionsScreen() {
  const { selectedId, trail, select, open, back, close } = useSubagentTrail()

  // The new chat or draft shown when no session is: its draft (once it has
  // one) and a key that changes only when another is opened, so the first
  // keystroke making it a draft doesn't remount the composer.
  const [draft, setDraft] = useState<{ id: string | null; key: number }>({
    id: null,
    key: 0,
  })

  const selectSession = (id: SessionId | null) => {
    select(id)
    if (id === null || draft.id !== null)
      setDraft((current) => ({ id: null, key: current.key + 1 }))
  }

  const selectDraft = (id: string) => {
    select(null)
    setDraft((current) => ({ id, key: current.key + 1 }))
  }

  useProvideOpenChat(selectSession, selectDraft)

  const draftCreated = (id: string) =>
    setDraft((current) => ({ ...current, id }))

  return {
    selectedId,
    trail,
    draft,
    selectSession,
    selectDraft,
    draftCreated,
    openSubagent: open,
    backSubagent: back,
    closeSubagents: close,
  }
}
