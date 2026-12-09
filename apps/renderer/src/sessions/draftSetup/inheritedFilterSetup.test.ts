import { RepoId, type Repo } from "@mp-lb/simplkode-app"
import { describe, expect, it } from "vitest"
import { noTagFilter } from "../sidebar/tagFilter"
import { inheritedFilterSetup } from "./inheritedFilterSetup"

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

const appRepo = makeRepo("00000000-0000-4000-8000-000000000001", "app")
const webRepo = makeRepo("00000000-0000-4000-8000-000000000002", "web")
const repos = [appRepo, webRepo]
const knownTags = new Set(["bug", "billing"])

describe("inheritedFilterSetup", () => {
  it("inherits a single included repo as user-set without locking tags", () => {
    expect(
      inheritedFilterSetup(
        { ...noTagFilter, included: ["app"] },
        repos,
        knownTags
      )
    ).toEqual({
      label: null,
      tags: [],
      repoIds: [appRepo.id],
      worktrees: false,
      model: null,
      notes: "",
      userSet: ["repos"],
    })
  })

  it("inherits a single included tag as user-set without locking repos", () => {
    expect(
      inheritedFilterSetup(
        { ...noTagFilter, included: ["billing"] },
        repos,
        knownTags
      )
    ).toEqual({
      label: null,
      tags: ["billing"],
      repoIds: [],
      worktrees: false,
      model: null,
      notes: "",
      userSet: ["tags"],
    })
  })

  it("leaves multi-select 'any' filters blank", () => {
    expect(
      inheritedFilterSetup(
        { ...noTagFilter, match: "any", included: ["app", "billing"] },
        repos,
        knownTags
      )
    ).toEqual({
      label: null,
      tags: [],
      repoIds: [],
      worktrees: false,
      model: null,
      notes: "",
      userSet: [],
    })
  })

  it("inherits all repos and tags in 'all' match mode", () => {
    expect(
      inheritedFilterSetup(
        { ...noTagFilter, match: "all", included: ["app", "billing", "bug"] },
        repos,
        knownTags
      )
    ).toEqual({
      label: null,
      tags: ["billing", "bug"],
      repoIds: [appRepo.id],
      worktrees: false,
      model: null,
      notes: "",
      userSet: ["repos", "tags"],
    })
  })

  it("ignores stale tags and exclusions", () => {
    expect(
      inheritedFilterSetup(
        { match: "any", included: ["stale"], excluded: ["bug"] },
        repos,
        knownTags
      )
    ).toEqual({
      label: null,
      tags: [],
      repoIds: [],
      worktrees: false,
      model: null,
      notes: "",
      userSet: [],
    })
  })
})
