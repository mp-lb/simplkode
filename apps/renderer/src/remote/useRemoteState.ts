import type { RemoteState } from "@mp-lb/simplcode-core"
import { useEffect, useState } from "react"
import { getDesktop } from "../getDesktop"

/**
 * Remote control's state, kept current, or null outside the desktop app
 * (and until it's read).
 */
export function useRemoteState(): RemoteState | null {
  const [state, setState] = useState<RemoteState | null>(null)

  useEffect(() => {
    const remote = getDesktop()?.remote
    if (!remote) return
    let live = true
    void remote.getState().then((next) => {
      if (live) setState(next)
    })

    const stop = remote.onState(setState)

    return () => {
      live = false
      stop()
    }
  }, [])

  return state
}

/** Whether remote control is set up enough to show: both addresses are set. */
export const remoteAvailable = (state: RemoteState | null) =>
  state !== null && state.relayUrl !== null && state.webUrl !== null
