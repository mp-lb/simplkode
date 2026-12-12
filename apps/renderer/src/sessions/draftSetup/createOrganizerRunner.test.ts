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
  notes: null,
})

const answer = (label: string): OrganizerOutcome => ({
  ok: true,
  value: {
    label,
    tags: [],
    repoIds: [],
    worktrees: false,
    model: null,
    notes: "",
  },
})

const setup = () => {
  const calls: Array<{
    text: string
    signal: AbortSignal
    resolve: (o: OrganizerOutcome) => void
  }> = []

  const answers: Array<string | null> = []
  const failures: Array<string> = []
  const calling: Array<boolean> = []

  const runner = createOrganizerRunner({
    organize: (r, signal) =>
      new Promise((resolve) => calls.push({ text: r.text, signal, resolve })),
    onAnswer: (picks) => answers.push(picks.label),
    onFailure: (reason) => failures.push(reason),
    onCallingChange: (c) => calling.push(c),
    throttleMs: 100,
    debounceMs: 300,
  })

  return { runner, calls, answers, failures, calling }
}

const flush = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("createOrganizerRunner", () => {
  it("asks at once, then at most once per throttle while typing, until a first answer", async () => {
    const { runner, calls } = setup()

    for (let i = 1; i <= 6; i++) {
      runner.update(request("x".repeat(i)))
      await vi.advanceTimersByTimeAsync(40)
    }

    // 0.24 seconds of typing, never pausing; the last change is still asked about.
    expect(calls.map((c) => c.text.length)).toEqual([1, 3, 5])
    await vi.advanceTimersByTimeAsync(100)
    expect(calls.map((c) => c.text.length)).toEqual([1, 3, 5, 6])
  })

  it("waits for a long pause after the last change once it has an answer", async () => {
    const { runner, calls } = setup()
    runner.update(request("fix"))
    await flush()
    calls[0]!.resolve(answer("Fix"))
    await flush()

    for (let i = 1; i <= 10; i++) {
      runner.update(request("fix " + "x".repeat(i)))
      await vi.advanceTimersByTimeAsync(100)
    }

    expect(calls).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls.map((c) => c.text)).toEqual(["fix", "fix xxxxxxxxxx"])
  })

  it("lets calls overlap, passing on each newer answer", async () => {
    const { runner, calls, answers } = setup()
    runner.update(request("one"))
    await vi.advanceTimersByTimeAsync(100)
    runner.update(request("two"))
    await vi.advanceTimersByTimeAsync(100)
    expect(calls.map((c) => c.text)).toEqual(["one", "two"])

    calls[0]!.resolve(answer("first"))
    await flush()
    calls[1]!.resolve(answer("second"))
    await flush()
    expect(answers).toEqual(["first", "second"])
  })

  it("drops an older call once a newer answer is passed on", async () => {
    const { runner, calls, answers } = setup()
    runner.update(request("one"))
    await vi.advanceTimersByTimeAsync(100)
    runner.update(request("two"))
    await vi.advanceTimersByTimeAsync(100)

    calls[1]!.resolve(answer("second"))
    await flush()
    expect(calls[0]!.signal.aborted).toBe(true)

    calls[0]!.resolve(answer("stale"))
    await flush()
    expect(answers).toEqual(["second"])
  })

  it("ignores a cancelled call's failure", async () => {
    const { runner, calls, answers, failures } = setup()
    runner.update(request("one"))
    await vi.advanceTimersByTimeAsync(100)
    runner.update(request("two"))
    await vi.advanceTimersByTimeAsync(100)

    calls[1]!.resolve(answer("second"))
    await flush()
    calls[0]!.resolve({ ok: false, reason: "unavailable", message: "x" })
    await flush()
    expect(failures).toEqual([])

    runner.update(request("three"))
    await vi.advanceTimersByTimeAsync(300)
    calls[2]!.resolve(answer("third"))
    await flush()
    expect(answers).toEqual(["second", "third"])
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
    await vi.advanceTimersByTimeAsync(100)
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
    const { runner, calls, calling } = setup()
    runner.update(request("fix"))
    expect(calling).toEqual([])

    await vi.advanceTimersByTimeAsync(100)
    expect(calling).toEqual([true])

    calls[0]!.resolve(answer("Fix"))
    await flush()
    expect(calling).toEqual([true, false])
  })

  it("stops for good at the first failure", async () => {
    const { runner, calls, failures, calling } = setup()
    runner.update(request("fix"))
    await vi.advanceTimersByTimeAsync(100)
    calls[0]!.resolve({ ok: false, reason: "too_large", message: "big" })
    await flush()

    runner.update(request("fix more"))
    await vi.advanceTimersByTimeAsync(2000)
    expect(failures).toEqual(["too_large"])
    expect(calls).toHaveLength(1)
    expect(calling.at(-1)).toBe(false)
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
