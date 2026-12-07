import { RepoId, type Repo } from "@mp-lb/simplcode-app"
import { describe, expect, it } from "vitest"
import { draftFilterTags } from "./draftFilterTags"

const makeRepo = (id: string, slug: string): Repo => ({
  id: RepoId.make(id),
  slug,
  localPath: `/tmp/${slug}`,
  remote: null,
  type: "github",
  emoji: "",
  tags: [],
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-12-05T09:00:00.000Z",
  updatedAt: "2026-12-05T09:00:00.000Z",
})

describe("draftFilterTags", () => {
  it("combines repo slugs and tags once each, dropping removed repos", () => {
    const app = makeRepo("00000000-0000-4000-8000-000000000001", "app")
    const missing = RepoId.make("00000000-0000-4000-8000-000000000002")
    const reposById = new Map([[app.id, app]])

    expect(
      draftFilterTags(
        { repoIds: [app.id, missing], tags: ["app", "bug"] },
        reposById
      )
    ).toEqual(["app", "bug"])
  })
})
