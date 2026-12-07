import type { AccountState } from "@mp-lb/simplcode-core"
import { useEffect, useState } from "react"
import { getDesktop } from "../getDesktop"

/**
 * The MAP Lab account's state, kept current, or null outside the desktop
 * app (and until it's read).
 */
export function useAccountState(): AccountState | null {
  const [state, setState] = useState<AccountState | null>(null)

  useEffect(() => {
    const account = getDesktop()?.account
    if (!account) return
    let live = true
    void account.getState().then((next) => {
      if (live) setState(next)
    })

    const stop = account.onState(setState)

    return () => {
      live = false
      stop()
    }
  }, [])

  return state
}
