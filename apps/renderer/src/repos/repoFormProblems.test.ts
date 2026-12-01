import type { Repo } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { repoFormProblems } from "./repoFormProblems"

const values = {
  slug: "app",
  localPath: "~/Work/app",
  remoteUrl: "https://github.com/acme/app",
  tags: [],
}

const repo: Repo = {
  id: "1",
  ...values,
  type: "github",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
}

describe("repoFormProblems", () => {
  it("accepts a complete repo", () => {
    expect(repoFormProblems(values, "2", [])).toEqual({})
  })

  it("asks for every field", () => {
    expect(
      Object.keys(
        repoFormProblems(
          { slug: " ", localPath: "", remoteUrl: "", tags: [] },
          "2",
          []
        )
      )
    ).toEqual(["slug", "localPath", "remoteUrl"])
  })

  it("keeps slugs to a tag's characters", () => {
    expect(repoFormProblems({ ...values, slug: "my app" }, "2", []).slug).toBe(
      "Use only letters, numbers, underscores and hyphens."
    )
  })

  it("rejects another repo's slug in any case", () => {
    expect(repoFormProblems({ ...values, slug: "APP" }, "2", [repo]).slug).toBe(
      "Another repo has this slug."
    )
  })

  it("wants the remote to be a URL", () => {
    expect(
      repoFormProblems({ ...values, remoteUrl: "acme/app" }, "2", []).remoteUrl
    ).toBe("Use a URL, such as https://github.com/acme/app.")
  })

  it("lets a repo keep its own slug", () => {
    expect(repoFormProblems(values, "1", [repo])).toEqual({})
  })
})
