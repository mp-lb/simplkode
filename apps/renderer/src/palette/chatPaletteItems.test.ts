import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it, vi } from "vitest"
import { chatPaletteItems } from "./chatPaletteItems"

const NOW = Date.parse("2026-12-07T12:00:00.000Z")

const session = (id: string, title: string) =>
  ({ id: id as SessionId, title }) as Session

const label = (
  id: string,
  overrides: Partial<SessionLabels>
): [SessionId, SessionLabels] => [
  id as SessionId,
  {
    id: id as SessionId,
    snoozedUntil: null,
    archived: false,
    archivedAt: null,
    pinnedAt: null,
    pinPosition: null,
    tags: [],
    repos: [],
    readAt: null,
    notes: "",
    snoozeNote: "",
    ...overrides,
  } as SessionLabels,
]

const repo = { id: "r1" as RepoId, slug: "simplkode" } as Repo

const items = (open = vi.fn(), reveal = vi.fn()) =>
  chatPaletteItems({
    sessions: [
      session("a", "Active"),
      session("s", "Snoozed one"),
      session("x", "Archived one"),
    ],
    labels: new Map([
      label("a", { tags: ["bug"], repos: [{ id: repo.id, worktree: null }] }),
      label("s", { snoozedUntil: "2026-12-08T09:00:00.000Z" as never }),
      label("x", { archived: true }),
    ]),
    reposById: new Map([[repo.id, repo]]),
    now: NOW,
    open,
    reveal,
  })

describe("chatPaletteItems", () => {
  it("leaves out archived chats and marks snoozed ones", () => {
    expect(items().map((i) => [i.title, i.subtitle])).toEqual([
      ["Active", null],
      ["Snoozed one", "Snoozed"],
    ])
  })

  it("finds a chat by its repos and tags", () => {
    expect(items()[0]?.keywords).toEqual(["simplkode", "bug", ""])
  })

  it("shows the chat in the sidebar, by its filter tags, then opens it", () => {
    const open = vi.fn()
    const reveal = vi.fn()
    items(open, reveal)[0]?.run()

    expect(reveal).toHaveBeenCalledWith(["simplkode", "bug"])
    expect(open).toHaveBeenCalledWith("a")
  })
})
