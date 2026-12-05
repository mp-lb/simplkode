import type { RepoId, ZapperRepoOverview } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { zapSummary } from "./zapSummary"

const overview = (
  services: ZapperRepoOverview["services"]
): ZapperRepoOverview => ({
  repoId: "repo-1" as RepoId,
  slug: "demo",
  worktree: false,
  services,
  links: [],
  tasks: [],
  error: null,
})

describe("zapSummary", () => {
  it("reports Not running when all services are down", () => {
    expect(
      zapSummary(overview([{ service: "web", status: "down", type: "native" }]))
    ).toEqual({
      runningCount: 0,
      pendingCount: 0,
      active: false,
      label: "Not running",
    })
  })

  it("summarizes running native and docker services", () => {
    expect(
      zapSummary(
        overview([
          { service: "web", status: "up", type: "native" },
          { service: "api", status: "up", type: "native" },
          { service: "db", status: "up", type: "docker" },
          { service: "worker", status: "pending", type: "native" },
        ])
      )
    ).toEqual({
      runningCount: 3,
      pendingCount: 1,
      active: true,
      label: "2 native · 1 docker",
    })
  })
})
