import type { DraftOrganization, OrganizerError } from "@mp-lb/simplkode-app"
import type { OrganizerOutcome } from "./OrganizerOutcome"
import type { OrganizerRequest } from "./OrganizerRequest"

// The organizer runs once the message has been still this long.
const DELAY_MS = 700

/**
 * Runs the organizer as a message is written: 0.7 seconds after the
 * last change, one call at a time. A change made during a call runs it again
 * once that call ends. Every answer is passed on (the user's fields are
 * protected where it's applied), even one for an older message.
 *
 * The first failure stops it for good: the user fills things in
 * themselves. `settle` skips the wait and resolves once the latest
 * message has an answer, or there's nothing to wait for. If the call
 * under way is for an older message, `settle` cancels it and asks about
 * the latest at once, so it never waits on more than one call.
 */
export function createOrganizerRunner(options: {
  readonly organize: (
    request: OrganizerRequest,
    signal: AbortSignal
  ) => Promise<OrganizerOutcome>
  readonly onAnswer: (picks: DraftOrganization) => void
  readonly onFailure: (
    reason: OrganizerError["reason"],
    message: string
  ) => void
  readonly onBusyChange: (busy: boolean) => void
  /** Whether a call is under way, as opposed to waiting out the delay. */
  readonly onCallingChange?: (calling: boolean) => void
  readonly delayMs?: number
}) {
  let latest: OrganizerRequest | null = null
  let latestKey = "null"
  let answeredKey = "null"
  let timer: ReturnType<typeof setTimeout> | null = null
  // The call under way: its message's key and how to cancel it.
  let calling: { key: string; controller: AbortController } | null = null
  let stopped = false
  let busy = false
  let wasCalling = false
  let waiters: Array<() => void> = []

  const isBusy = () =>
    !stopped &&
    (timer !== null || calling !== null || latestKey !== answeredKey)

  const refresh = () => {
    const nowCalling = !stopped && calling !== null

    if (nowCalling !== wasCalling) {
      wasCalling = nowCalling
      options.onCallingChange?.(nowCalling)
    }

    const next = isBusy()

    if (next !== busy) {
      busy = next
      options.onBusyChange(busy)
    }

    if (!next) {
      const done = waiters
      waiters = []
      done.forEach((resolve) => resolve())
    }
  }

  const call = () => {
    if (calling || stopped || latest === null) return refresh()

    const key = latestKey
    const controller = new AbortController()
    const mine = { key, controller }
    calling = mine
    refresh()

    void options.organize(latest, controller.signal).then((outcome) => {
      // A call cancelled for a newer one has nothing to say.
      if (calling !== mine) return
      calling = null
      if (stopped) return refresh()

      if (!outcome.ok) {
        stopped = true
        options.onFailure(outcome.reason, outcome.message)
        return refresh()
      }

      if (key === latestKey) answeredKey = key
      options.onAnswer(outcome.value)
      // Changed meanwhile, and its wait is over: run again now.
      if (latestKey !== answeredKey && timer === null) call()
      else refresh()
    })
  }

  return {
    /** The message (and the user's fields) changed; null when there's nothing to organize. */
    update(request: OrganizerRequest | null) {
      if (stopped) return
      const key = JSON.stringify(request)
      if (key === latestKey) return

      latest = request
      latestKey = key
      if (timer) clearTimeout(timer)
      timer = null
      // With nothing to organize, there's nothing to answer.
      if (request === null) answeredKey = key
      else
        timer = setTimeout(() => {
          timer = null
          call()
        }, options.delayMs ?? DELAY_MS)
      refresh()
    },

    /** Resolves once the latest message has an answer, the runner stopped, or there's nothing to do. */
    settle(): Promise<void> {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }

      // Don't wait on a call for an older message: ask about the latest now.
      if (calling && calling.key !== latestKey) {
        calling.controller.abort()
        calling = null
      }

      if (!calling && latestKey !== answeredKey) call()

      if (!isBusy()) return Promise.resolve()
      return new Promise((resolve) => waiters.push(resolve))
    },

    /** Stops it, as when the page goes; a call under way is ignored. */
    dispose() {
      stopped = true
      if (timer) clearTimeout(timer)
      timer = null
      calling?.controller.abort()
      calling = null
      refresh()
    },
  }
}
