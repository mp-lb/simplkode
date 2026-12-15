import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom, useAtom } from "jotai"
import { useSessionLabels } from "../data/useSessionLabels"
import { notesShownAtom } from "./notesShownAtom"

const openEmptyNotes = atom<SessionId | null>(null)

export function useNotesVisibility(id: SessionId | null) {
  const labels = useSessionLabels()
  const hasNotes = Boolean(id && labels.get(id)?.notes.trim())
  const [saved, setSaved] = useAtom(notesShownAtom)
  const [temporary, setTemporary] = useAtom(openEmptyNotes)

  return {
    hasNotes,
    shown: hasNotes ? saved : id !== null && temporary === id,
    setShown: (shown: boolean) => {
      if (hasNotes) setSaved(shown)
      else setTemporary(shown ? id : null)
    },
    setTemporary,
  }
}
