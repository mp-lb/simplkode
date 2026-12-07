import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useEffect, useRef } from "react"
import { useSessionLabels } from "../data/useSessionLabels"
import { draftIds } from "./draftIds"
import { duplicateDraft } from "./duplicateDraft"
import { useDrafts } from "./useDrafts"

/**
 * Duplicates a chat as a new chat's draft (see `duplicateDraft`) and opens
 * it. It opens once the drafts have it, as its composer reads it only once.
 */
export function useDuplicateChat(onSelectDraft: (id: string) => void) {
  const labels = useSessionLabels()
  const drafts = useDrafts()
  // The draft to open as soon as the drafts have it.
  const opening = useRef<string | null>(null)

  useEffect(() => {
    const id = opening.current
    if (id === null || !drafts.byId?.has(id)) return
    opening.current = null
    onSelectDraft(id)
  }, [drafts.byId, onSelectDraft])

  return (id: SessionId) => {
    const draftId = draftIds.newChat()
    drafts.save(draftId, duplicateDraft(labels.get(id)))
    opening.current = draftId
  }
}
