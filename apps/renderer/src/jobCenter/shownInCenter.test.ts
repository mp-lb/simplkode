import { describe, expect, it } from "vitest"
import type { CenterJob } from "./CenterJob"
import { shownInCenter } from "./shownInCenter"

const job = (
  state: CenterJob["state"],
  startedAt: number,
  finishedAt: number | null = null
): CenterJob => ({
  key: "k",
  title: "t",
  detail: "d",
  state,
  startedAt,
  finishedAt,
  progress: null,
  open: null,
  actions: [],
})

describe("shownInCenter", () => {
  it("hides a running job until it's taken two seconds", () => {
    expect(shownInCenter(job("running", 1000), 2500)).toBe(false)
    expect(shownInCenter(job("running", 1000), 3000)).toBe(true)
  })

  it("hides a done job that was quick, and shows one that wasn't", () => {
    expect(shownInCenter(job("done", 0, 500), 99_999)).toBe(false)
    expect(shownInCenter(job("done", 0, 5000), 99_999)).toBe(true)
  })

  it("always shows failed and stopped jobs", () => {
    expect(shownInCenter(job("failed", 1000), 1000)).toBe(true)
    expect(shownInCenter(job("stopped", 0, 10), 10)).toBe(true)
  })
})
