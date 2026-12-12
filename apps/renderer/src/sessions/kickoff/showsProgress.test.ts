import { describe, expect, it } from "vitest"
import type { SetupJob } from "./SetupJob"
import { showsProgress } from "./showsProgress"
import { startStep } from "./startStep"

const job: SetupJob = {
  input: {} as never,
  startedAt: 0,
  phase: "running",
  steps: [],
  error: null,
  session: null,
}

const worktree = {
  ...startStep,
  id: "worktree:a",
  label: "Create a worktree of a",
}

describe("showsProgress", () => {
  it("hides a kick-off still planning its steps", () => {
    expect(showsProgress(job)).toBe(false)
  })

  it("hides a kick-off that only starts the agent", () => {
    expect(showsProgress({ ...job, steps: [startStep] })).toBe(false)
    expect(
      showsProgress({ ...job, phase: "started", steps: [startStep] })
    ).toBe(false)
  })

  it("shows a kick-off with repo setup to do", () => {
    expect(showsProgress({ ...job, steps: [worktree, startStep] })).toBe(true)
  })

  it("shows a kick-off that failed", () => {
    expect(
      showsProgress({ ...job, phase: "failed", steps: [startStep] })
    ).toBe(true)
  })
})
