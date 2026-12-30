import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { act, renderHook } from "@testing-library/react"
import * as Effect from "effect/Effect"
import type { ReactNode } from "react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { SessionsConnection } from "../server/SessionsConnection"
import { sessionsConnectionContext } from "../server/sessionsConnectionContext"
import { sessionsDataContext } from "./data/sessionsDataContext"
import { useMarkRead } from "./useMarkRead"

const START = Date.parse("2026-12-05T10:00:00Z")
const id = "chat" as SessionId

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Opens a read chat whose snooze ends in a minute; gives its `snooze` calls. */
const openSnoozed = () => {
  const snooze = vi.fn(() => Effect.void)
  const connection = { app: { snooze } } as unknown as SessionsConnection

  const labels = new Map([
    [
      id,
      {
        id,
        snoozedUntil: new Date(START + 60_000).toISOString(),
        readAt: new Date(START).toISOString(),
      } as SessionLabels,
    ],
  ])

  const wrapper = ({ children }: { children: ReactNode }) => (
    <sessionsConnectionContext.Provider value={connection}>
      <sessionsDataContext.Provider
        value={{ sessions: [], labels, repos: [], locks: [] }}
      >
        {children}
      </sessionsDataContext.Provider>
    </sessionsConnectionContext.Provider>
  )

  renderHook(() => useMarkRead(id, null), { wrapper })
  return snooze
}

it("clears the ended snooze of a chat that's open", () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true)
  const snooze = openSnoozed()
  expect(snooze).not.toHaveBeenCalled()

  act(() => vi.advanceTimersByTime(61_000))
  expect(snooze).toHaveBeenCalledExactlyOnceWith({ id, until: null })
})

it("waits for the user to come back to the window", () => {
  const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(false)
  const snooze = openSnoozed()
  act(() => vi.advanceTimersByTime(61_000))
  expect(snooze).not.toHaveBeenCalled()

  hasFocus.mockReturnValue(true)
  act(() => {
    window.dispatchEvent(new Event("focus"))
  })

  expect(snooze).toHaveBeenCalledOnce()
})
