import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it, vi } from "vitest"
import { gitPaletteItems } from "./gitPaletteItems"

describe("gitPaletteItems", () => {
  it("offers all repos without an open chat with repos", () => {
    const titles = gitPaletteItems({
      chat: null,
      open: () => {},
      binding: null,
    }).map((i) => i.title)

    expect(titles).toEqual(["Git: all repos"])
  })

  it("offers the open chat's repos first, by count, opening the dialog on them", () => {
    const open = vi.fn()

    const items = gitPaletteItems({
      chat: { sessionId: "s1" as SessionId, repoCount: 2 },
      open,
      binding: null,
    })

    expect(items.map((i) => i.title)).toEqual([
      "Git: 2 repos",
      "Git: all repos",
    ])

    items[0]?.run()
    expect(open).toHaveBeenCalledWith({ _tag: "chat", sessionId: "s1" })
  })

  it("says repo for a single repo", () => {
    const items = gitPaletteItems({
      chat: { sessionId: "s1" as SessionId, repoCount: 1 },
      open: () => {},
      binding: null,
    })

    expect(items[0]?.title).toBe("Git: 1 repo")
  })

  it("shows the shortcut's keys on the item the shortcut opens", () => {
    const binding = { keys: "mod+shift+g" }

    const keys = (chat: Parameters<typeof gitPaletteItems>[0]["chat"]) =>
      gitPaletteItems({ chat, open: () => {}, binding }).map((i) => i.binding)

    expect(keys(null)).toEqual([binding])
    expect(keys({ sessionId: "s1" as SessionId, repoCount: 1 })).toEqual([
      binding,
      null,
    ])
  })
})
