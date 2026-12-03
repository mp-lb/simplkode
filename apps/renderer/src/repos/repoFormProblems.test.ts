import { type Repo, RepoId } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { repoFormProblems } from "./repoFormProblems"
import type { RepoFormValues } from "./RepoFormValues"

const values: RepoFormValues = {
  type: "github",
  slug: "app",
  localPath: "~/Work/app",
  remoteUrl: "https://github.com/acme/app",
  tags: [],
  setupCommand: "",
}

const repo: Repo = {
  id: RepoId.make("00000000-0000-4000-8000-000000000001"),
  ...values,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
}

describe("repoFormProblems", () => {
  it("accepts a complete repo", () => {
    expect(repoFormProblems(values, null, [])).toEqual({})
  })

  it("asks for every field", () => {
    expect(
      Object.keys(
        repoFormProblems(
          {
            type: "github",
            slug: " ",
            localPath: "",
            remoteUrl: "",
            tags: [],
            setupCommand: "",
          },
          null,
          []
        )
      )
    ).toEqual(["slug", "localPath", "remoteUrl"])
  })

  it("keeps slugs to a tag's characters", () => {
    expect(repoFormProblems({ ...values, slug: "my app" }, null, []).slug).toBe(
      "Use only letters, numbers, underscores and hyphens."
    )
  })

  it("rejects another repo's slug in any case", () => {
    expect(
      repoFormProblems({ ...values, slug: "APP" }, null, [repo]).slug
    ).toBe("Another repo has this slug.")
  })

  it("wants the remote to be a URL", () => {
    expect(
      repoFormProblems({ ...values, remoteUrl: "acme/app" }, null, []).remoteUrl
    ).toBe("Use a URL, such as https://github.com/acme/app.")
  })

  it("asks a plain folder for no remote", () => {
    expect(
      repoFormProblems({ ...values, type: "folder", remoteUrl: "" }, null, [])
    ).toEqual({})
  })

  it("lets a repo keep its own slug", () => {
    expect(repoFormProblems(values, repo.id, [repo])).toEqual({})
  })
})
