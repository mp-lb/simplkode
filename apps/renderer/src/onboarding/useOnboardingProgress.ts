import { useState } from "react"

/**
 * Which steps are done, and which one is open: the one the user opened,
 * or else the first that isn't done (none once all are).
 */
export function useOnboardingProgress(ids: ReadonlyArray<string>) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  const [opened, setOpened] = useState<string | null>(null)
  const open = opened ?? ids.find((id) => !done.has(id)) ?? null

  /** Marks a step done, folding it and opening the next. */
  const complete = (id: string) => {
    setDone(new Set([...done, id]))
    setOpened(null)
  }

  /** Opens a done step to look at or change it, or folds it again. */
  const toggle = (id: string) => setOpened(open === id ? null : id)

  return { done, open, complete, toggle, finished: done.size === ids.length }
}
