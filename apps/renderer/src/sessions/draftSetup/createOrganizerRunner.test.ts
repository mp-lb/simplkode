import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createOrganizerRunner } from "./createOrganizerRunner"
import type { OrganizerOutcome } from "./OrganizerOutcome"
import type { OrganizerRequest } from "./OrganizerRequest"

const request = (text: string): OrganizerRequest => ({
  text,
  label: null,
  tags: null,
  repoIds: null,
  worktrees: null,
  model: null,
})

const answer = (label: string): OrganizerOutcome => ({
  ok: true,
  value: { label, tags: [], repoIds: [], worktrees: false, model: null },
})

const setup = () => {
  const calls: Array<{
    text: string
    signal: AbortSignal
    resolve: (o: OrganizerOutcome) => void
  }> = []

  const answers: Array<string | null> = []
  const failures: Array<string> = []
  const busy: Array<boolean> = []
  const calling: Array<boolean> = []

  const runner = createOrganizerRunner({
    organize: (r, signal) =>
      new Promise((resolve) => calls.push({ text: r.text, signal, resolve })),
    onAnswer: (picks) => answers.push(picks.label),
    onFailure: (reason) => failures.push(reason),
    onBusyChange: (b) => busy.push(b),
    onCallingChange: (c) => calling.push(c),
    delayMs: 1000,
  })

  return { runner, calls, answers, failures, busy, calling }
}

const flush = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("createOrganizerRunner", () => {
  it("waits for the delay after the last change", async () => {
    const { runner, calls } = setup()
    runner.update(request("f"))
    await vi.advanceTimersByTimeAsync(600)
    runner.update(request("fix"))
    await vi.advanceTimersByTimeAsync(900)
    expect(calls).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(100)
    expect(calls.map((c) => c.text)).toEqual(["fix"])
  })

  it("makes one call at a time, running again for a change made meanwhile", async () => {
    const { runner, calls, answers } = setup()
    runner.update(request("one"))
    await vi.advanceTimersByTimeAsync(1000)
    runner.update(request("two"))
    await vi.advanceTimersByTimeAsync(1000)
    expect(calls).toHaveLength(1)

    calls[0]!.resolve(answer("first"))
    await flush()
    expect(answers).toEqual(["first"])
    expect(calls.map((c) => c.text)).toEqual(["one", "two"])
  })

  it("settles at once without the wait, once the latest message is answered", async () => {
    const { runner, calls } = setup()
    runner.update(request("fix"))
    let settled = false
    void runner.settle().then(() => (settled = true))
    await flush()
    expect(calls).toHaveLength(1)
    expect(settled).toBe(false)

    calls[0]!.resolve(answer("x"))
    await flush()
    expect(settled).toBe(true)
  })

  it("cancels a call for an older message when settling, asking about the latest", async () => {
    const { runner, calls, answers } = setup()
    runner.update(request("hello there"))
    await vi.advanceTimersByTimeAsync(1000)
    runner.update(request("fix the login page"))

    let settled = false
    void runner.settle().then(() => (settled = true))
    await flush()
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(calls.map((c) => c.text)).toEqual([
      "hello there",
      "fix the login page",
    ])

    // The cancelled call's answer is ignored, even if it still arrives.
    calls[0]!.resolve(answer("stale"))
    await flush()
    expect(settled).toBe(false)

    calls[1]!.resolve(answer("fresh"))
    await flush()
    expect(answers).toEqual(["fresh"])
    expect(settled).toBe(true)
  })

  it("is calling only while a call is under way, not during the wait", async () => {
    const { runner, calls, busy, calling } = setup()
    runner.update(request("fix"))
    expect(busy.at(-1)).toBe(true)
    expect(calling).toEqual([])

    await vi.advanceTimersByTimeAsync(1000)
    expect(calling).toEqual([true])

    calls[0]!.resolve(answer("Fix"))
    await flush()
    expect(calling).toEqual([true, false])
  })

  it("stops for good at the first failure", async () => {
    const { runner, calls, failures, busy } = setup()
    runner.update(request("fix"))
    await vi.advanceTimersByTimeAsync(1000)
    calls[0]!.resolve({ ok: false, reason: "too_large", message: "big" })
    await flush()

    runner.update(request("fix more"))
    await vi.advanceTimersByTimeAsync(2000)
    expect(failures).toEqual(["too_large"])
    expect(calls).toHaveLength(1)
    expect(busy.at(-1)).toBe(false)
    await expect(runner.settle()).resolves.toBeUndefined()
  })

  it("has nothing to do without a message", async () => {
    const { runner, calls } = setup()
    runner.update(request("fix"))
    runner.update(null)
    await vi.advanceTimersByTimeAsync(2000)
    expect(calls).toHaveLength(0)
    await expect(runner.settle()).resolves.toBeUndefined()
  })
})
