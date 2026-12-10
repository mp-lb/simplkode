import { useCallback } from "react"
import { useKickoffs } from "../kickoff/useKickoffs"
import { useDrafts } from "./useDrafts"

/**
 * Deletes a draft from anywhere, stopping its kick-off first if it's
 * running. The server cleans up any worktrees it held.
 */
export function useDeleteDraft(): (id: string) => void {
  const { remove } = useDrafts()
  const { cancel } = useKickoffs()

  return useCallback(
    (id: string) => {
      cancel(id)
      remove(id)
    },
    [cancel, remove]
  )
}
