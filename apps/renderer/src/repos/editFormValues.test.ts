import type { RepoId, ResolvedRepo } from "@mp-lb/simplkode-app"
import { describe, expect, it } from "vitest"
import { editFormValues } from "./editFormValues"

const repo: ResolvedRepo = {
  id: "r1" as RepoId,
  slug: "fitout",
  localPath: "~/Work/fitout",
  remote: "acme/fitout",
  type: "github",
  emoji: "🔧",
  description: "Mine",
  tags: ["web"],
  setupCommand: "pnpm install",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  overrides: ["description"],
  config: { _tag: "missing" },
}

describe("editFormValues", () => {
  it("starts from the repo's overrides, leaving inherited settings empty", () => {
    expect(editFormValues(repo)).toEqual({
      type: "github",
      slug: "fitout",
      localPath: "~/Work/fitout",
      remote: "acme/fitout",
      emoji: "",
      description: "Mine",
      tags: [],
      setupCommand: "",
    })
  })
})
