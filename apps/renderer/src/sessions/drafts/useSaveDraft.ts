import type { DraftContent } from "@mp-lb/simplkode-app"
import { useCallback, useEffect, useRef } from "react"
import { useDrafts } from "./useDrafts"

// Typing saves at most this often.
const DELAY_MS = 400

/**
 * Saves a draft shortly after it changes, and right away when the composer
 * goes (say, on switching chats), so nothing typed is lost.
 */
export function useSaveDraft() {
  const { save } = useDrafts()
  const pending = useRef<{ id: string; content: DraftContent } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (pending.current) save(pending.current.id, pending.current.content)
    pending.current = null
  }, [save])

  useEffect(() => flush, [flush])

  const schedule = useCallback(
    (id: string, content: DraftContent) => {
      pending.current = { id, content }
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(flush, DELAY_MS)
    },
    [flush]
  )

  /** Drops a change not saved yet, as when the draft is sent. */
  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    pending.current = null
  }, [])

  return { schedule, flush, cancel }
}
