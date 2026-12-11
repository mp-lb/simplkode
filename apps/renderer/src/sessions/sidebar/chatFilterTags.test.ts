import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { chatFilterTags } from "./chatFilterTags"

const repo = (id: string, slug: string) =>
  [id as RepoId, { id, slug } as unknown as Repo] as const

const reposById = new Map([repo("r1", "app"), repo("r2", "api")])

const label = (tags: string[], repoIds: string[]): SessionLabels => ({
  id: "s" as SessionId,
  snoozedUntil: null,
  archived: false,
  archivedAt: null,
  pinnedAt: null,
  pinPosition: null,
  tags,
  readAt: null,
  notes: "",
  snoozeNote: "",
  repos: repoIds.map((id) => ({ id: id as RepoId, worktree: null })),
})

describe("chatFilterTags", () => {
  it("gives repos' slugs, then the chat's tags, each once", () => {
    expect(
      chatFilterTags(label(["bug", "app"], ["r1", "r2"]), reposById)
    ).toEqual(["app", "api", "bug"])
  })

  it("leaves out repos deleted since", () => {
    expect(chatFilterTags(label([], ["gone"]), reposById)).toEqual([])
  })

  it("gives nothing for a chat without labels", () => {
    expect(chatFilterTags(undefined, reposById)).toEqual([])
  })
})
