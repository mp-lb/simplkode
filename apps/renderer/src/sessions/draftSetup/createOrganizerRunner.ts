import type { DraftOrganization, OrganizerError } from "@mp-lb/simplkode-app"
import type { OrganizerOutcome } from "./OrganizerOutcome"
import type { OrganizerRequest } from "./OrganizerRequest"

// The organizer runs once the message has been still this long…
const DEBOUNCE_MS = 150
// …or once a change has waited this long, however fast the typing.
const MAX_WAIT_MS = 1000

type Call = {
  readonly seq: number
  readonly key: string
  readonly controller: AbortController
}

/**
 * Runs the organizer as a message is written, so it's usually prepared by
 * the time the user stops: 0.15 seconds after the last change, and at
 * least once a second while they keep typing. Calls may overlap. Answers
 * are passed on newest call first: once one is, older calls are cancelled
 * and anything they'd say is dropped, so a slow old answer never replaces
 * a newer one. (The user's fields are protected where it's applied.)
 *
 * The first failure stops it for good: the user fills things in
 * themselves. `settle` skips the wait and resolves once the latest
 * message has an answer, or there's nothing to wait for. It cancels calls
 * for older messages and asks about the latest at once, unless that's
 * already under way.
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
  /** Whether a call is under way, as opposed to waiting out the delay. */
  readonly onCallingChange: (calling: boolean) => void
  readonly debounceMs?: number
  readonly maxWaitMs?: number
}) {
  const debounceMs = options.debounceMs ?? DEBOUNCE_MS
  const maxWaitMs = options.maxWaitMs ?? MAX_WAIT_MS

  let latest: OrganizerRequest | null = null
  let latestKey = "null"
  let answeredKey = "null"
  let timer: ReturnType<typeof setTimeout> | null = null
  // When the oldest change not yet asked about was made.
  let pendingSince: number | null = null
  let nextSeq = 0
  const calls = new Set<Call>()
  let stopped = false
  let wasCalling = false
  let waiters: Array<() => void> = []

  const isBusy = () =>
    !stopped && (timer !== null || calls.size > 0 || latestKey !== answeredKey)

  const refresh = () => {
    const nowCalling = !stopped && calls.size > 0

    if (nowCalling !== wasCalling) {
      wasCalling = nowCalling
      options.onCallingChange(nowCalling)
    }

    if (!isBusy()) {
      const done = waiters
      waiters = []
      done.forEach((resolve) => resolve())
    }
  }

  const cancel = (call: Call) => {
    call.controller.abort()
    calls.delete(call)
  }

  const clearTimer = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }

  const isAsking = (key: string) => [...calls].some((c) => c.key === key)

  const settleAnswer = (call: Call, outcome: OrganizerOutcome) => {
    // Cancelled, or older than an answer already passed on.
    if (!calls.has(call)) return
    calls.delete(call)
    if (stopped) return refresh()

    if (!outcome.ok) {
      stopped = true
      calls.forEach(cancel)
      options.onFailure(outcome.reason, outcome.message)
      return refresh()
    }

    calls.forEach((other) => other.seq < call.seq && cancel(other))
    if (call.key === latestKey) answeredKey = call.key
    options.onAnswer(outcome.value)
    refresh()
  }

  const call = () => {
    pendingSince = null
    if (stopped || latest === null || isAsking(latestKey)) return refresh()

    const mine: Call = {
      seq: nextSeq++,
      key: latestKey,
      controller: new AbortController(),
    }

    calls.add(mine)
    refresh()

    void options
      .organize(latest, mine.controller.signal)
      .then((outcome) => settleAnswer(mine, outcome))
  }

  const schedule = () => {
    clearTimer()
    const at = Date.now()
    pendingSince ??= at
    const wait = Math.min(debounceMs, pendingSince + maxWaitMs - at)

    timer = setTimeout(
      () => {
        timer = null
        call()
      },
      Math.max(0, wait)
    )
  }

  return {
    /** The message (and the user's fields) changed; null when there's nothing to organize. */
    update(request: OrganizerRequest | null) {
      if (stopped) return
      const key = JSON.stringify(request)
      if (key === latestKey) return

      latest = request
      latestKey = key

      // With nothing to organize, there's nothing to answer.
      if (request === null) {
        clearTimer()
        pendingSince = null
        answeredKey = key
        calls.forEach(cancel)
      } else schedule()

      refresh()
    },

    /** Resolves once the latest message has an answer, the runner stopped, or there's nothing to do. */
    settle(): Promise<void> {
      clearTimer()

      // Don't wait on calls for older messages: ask about the latest now.
      calls.forEach((c) => c.key !== latestKey && cancel(c))
      if (latestKey !== answeredKey) call()
      else pendingSince = null
      refresh()

      if (!isBusy()) return Promise.resolve()
      return new Promise((resolve) => waiters.push(resolve))
    },

    /** Stops it, as when the page goes; calls under way are cancelled. */
    dispose() {
      stopped = true
      clearTimer()
      calls.forEach(cancel)
      refresh()
    },
  }
}
