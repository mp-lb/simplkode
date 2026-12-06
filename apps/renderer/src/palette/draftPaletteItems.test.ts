import type { Draft, Repo, RepoId } from "@mp-lb/simplcode-app"
import { describe, expect, it, vi } from "vitest"
import { draftPaletteItems } from "./draftPaletteItems"

const draft = (overrides: Partial<Draft>) =>
  ({
    id: "draft:1",
    sessionId: null,
    title: null,
    text: "Fix the login bug",
    tags: [],
    repoIds: [],
    schedule: null,
    updatedAt: "2026-12-07T10:00:00.000Z",
    ...overrides,
  }) as Draft

const repo = { id: "r1" as RepoId, slug: "simplcode" } as Repo

describe("draftPaletteItems", () => {
  it("lists new chats' drafts, newest first, styled as drafts, and leaves out replies", () => {
    const items = draftPaletteItems({
      drafts: [
        draft({ id: "old", updatedAt: "2026-12-06T10:00:00.000Z" as never }),
        draft({ id: "reply", sessionId: "s1" as never }),
        draft({ id: "new", schedule: {} as never }),
      ],
      reposById: new Map(),
      open: () => {},
      reveal: () => {},
    })

    expect(items.map((i) => [i.id, i.source, i.subtitle])).toEqual([
      ["draft:new", "draft", "Scheduled draft"],
      ["draft:old", "draft", "Draft"],
    ])

    expect(items[0]?.title).toBe("Fix the login bug")
  })

  it("shows the draft in the sidebar by its repos and tags, then opens it", () => {
    const open = vi.fn()
    const reveal = vi.fn()
    draftPaletteItems({
      drafts: [draft({ repoIds: [repo.id], tags: ["bug"] })],
      reposById: new Map([[repo.id, repo]]),
      open,
      reveal,
    })[0]?.run()

    expect(reveal).toHaveBeenCalledWith(["simplcode", "bug"])
    expect(open).toHaveBeenCalledWith("draft:1")
  })
})
