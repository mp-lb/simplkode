import { describe, expect, it } from "vitest"
import type { CenterJob } from "./CenterJob"
import { orderCenterJobs } from "./orderCenterJobs"

const job = (
  key: string,
  state: CenterJob["state"],
  startedAt: number,
  finishedAt: number | null = null
): CenterJob => ({
  key,
  title: key,
  detail: "",
  state,
  startedAt,
  finishedAt,
  progress: null,
  open: null,
  actions: [],
})

describe("orderCenterJobs", () => {
  it("puts stuck jobs first, then running, then ended, newest first", () => {
    const ordered = orderCenterJobs([
      job("old-done", "done", 0, 10),
      job("running", "running", 5),
      job("new-done", "done", 0, 20),
      job("stuck", "failed", 1),
      job("stopped", "stopped", 0, 15),
    ])

    expect(ordered.map((j) => j.key)).toEqual([
      "stuck",
      "running",
      "new-done",
      "stopped",
      "old-done",
    ])
  })
})
