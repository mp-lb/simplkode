import { describe, expect, it } from "vitest"
import { applySetupEvent } from "./applySetupEvent"
import type { SetupJob } from "./SetupJob"

const job: SetupJob = {
  input: {
    label: "fix login",
    prompt: { text: "hi", attachments: [] },
    model: { provider: "claude", model: "opus" } as never,
    access: "full" as never,
    repos: { repoIds: [], worktrees: true },
    labels: { tags: [], notes: "", pinned: false },
  },
  startedAt: 0,
  phase: "running",
  steps: [],
  error: null,
  session: null,
}

const plan = applySetupEvent(job, {
  _tag: "plan",
  steps: [{ id: "setup:a", label: "Set up a", command: "pnpm i" }],
})

describe("applySetupEvent", () => {
  it("lays out the plan, then the agent's start", () => {
    expect(plan.steps.map((step) => [step.id, step.status])).toEqual([
      ["setup:a", "pending"],
      ["start", "pending"],
    ])
  })

  it("follows a step through its output to done", () => {
    const events = [
      { _tag: "started", step: "setup:a" },
      { _tag: "output", step: "setup:a", text: "one\n" },
      { _tag: "output", step: "setup:a", text: "two\n" },
      { _tag: "done", step: "setup:a" },
    ] as const

    const after = events.reduce(applySetupEvent, plan)

    expect(after.steps[0]).toMatchObject({
      status: "done",
      output: "one\ntwo\n",
    })

    expect(after.phase).toBe("running")
  })

  it("fails the job at the step that failed", () => {
    const after = applySetupEvent(plan, {
      _tag: "failed",
      step: "setup:a",
      message: "Exited with code 1.",
    })

    expect(after.phase).toBe("failed")
    expect(after.steps[0]).toMatchObject({
      status: "failed",
      error: "Exited with code 1.",
    })

    expect(after.error).toBeNull()
  })

  it("keeps a failure that no step owns on the job", () => {
    const after = applySetupEvent(plan, {
      _tag: "failed",
      step: "",
      message: "A repo is gone.",
    })

    expect(after.error).toBe("A repo is gone.")
  })
})
