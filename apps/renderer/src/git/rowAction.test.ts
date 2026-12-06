import type { GitRepoStatus } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { rowAction } from "./rowAction"

const status = (overrides: Partial<GitRepoStatus>) =>
  ({
    branch: "main",
    upstream: "origin/main",
    changes: [],
    error: null,
    ...overrides,
  }) as GitRepoStatus

describe("rowAction", () => {
  it("commits changes first, then syncs, or publishes a new branch", () => {
    expect(rowAction(status({ changes: [{ code: " M", path: "a" }] }))).toBe(
      "commit"
    )

    expect(rowAction(status({}))).toBe("sync")
    expect(rowAction(status({ upstream: null }))).toBe("publish")
  })

  it("has none without a branch or a readable status", () => {
    expect(rowAction(status({ branch: null }))).toBeNull()
    expect(rowAction(status({ error: "gone" }))).toBeNull()
  })
})
