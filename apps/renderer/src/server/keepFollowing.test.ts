import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Stream from "effect/Stream"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { keepFollowing } from "./keepFollowing"

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([
  ["a failure", Stream.fail("lost")],
  ["a server defect", Stream.die("broken")],
])("subscribes again after %s, until interrupted", async (_, broken) => {
  let subscriptions = 0
  const seen: number[] = []

  const stream = Stream.suspend(() =>
    Stream.concat(Stream.make(++subscriptions), broken)
  )

  const fiber = Effect.runFork(keepFollowing(stream, (n) => seen.push(n)))

  await vi.advanceTimersByTimeAsync(2_500)
  expect(seen).toEqual([1, 2, 3])

  Effect.runFork(Fiber.interrupt(fiber))
  await vi.advanceTimersByTimeAsync(5_000)
  expect(seen).toEqual([1, 2, 3])
})
