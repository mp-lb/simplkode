import type { GitRepoResult } from "@mp-lb/simplcode-app"
import { useEffect, useState } from "react"

const FLASH_MS = 2000

const successes: Partial<Record<GitRepoResult["status"], string>> = {
  committed: "committed",
  synced: "synced",
  published: "published",
  nothing_to_commit: "nothing to commit",
}

/**
 * A word for a result that just worked, for a moment after it arrives (like
 * a copy button's tick), then null. Failures aren't flashed: they stay put
 * (see `resultProblem`).
 */
export function useResultFlash(result: GitRepoResult | null): string | null {
  const [seen, setSeen] = useState(result)
  const [flash, setFlash] = useState<string | null>(null)

  // A new result flashes, set while rendering so it shows straight away.
  if (result !== seen) {
    setSeen(result)
    setFlash(result ? (successes[result.status] ?? null) : null)
  }

  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flash, seen])

  return flash
}
