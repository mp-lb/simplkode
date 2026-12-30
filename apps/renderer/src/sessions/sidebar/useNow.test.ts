import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { useNow } from "./useNow"

const START = Date.parse("2026-12-05T10:00:00Z")
const HOUR = 60 * 60 * 1000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => vi.useRealTimers())

const follow = (changeAt: number) =>
  renderHook(() => useNow((now) => (changeAt > now ? changeAt : null))).result

it("refreshes when the next change comes, and not before", () => {
  const now = follow(START + HOUR)
  act(() => vi.advanceTimersByTime(HOUR - 1000))
  expect(now.current).toBe(START)

  act(() => vi.advanceTimersByTime(2000))
  expect(now.current).toBeGreaterThanOrEqual(START + HOUR)
})

it("catches up soon after the computer slept through the change", () => {
  const now = follow(START + HOUR)
  // The clock moves on while timers stand still.
  vi.setSystemTime(START + 2 * HOUR)
  act(() => vi.advanceTimersByTime(15_000))
  expect(now.current).toBeGreaterThanOrEqual(START + 2 * HOUR)
})
