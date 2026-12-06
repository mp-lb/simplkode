import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it, vi } from "vitest"
import { gitPaletteItems } from "./gitPaletteItems"

describe("gitPaletteItems", () => {
  it("offers only all-repo status and sync without an open chat with repos", () => {
    const ids = gitPaletteItems({ chat: null, start: () => {} }).map(
      (i) => i.id
    )

    expect(ids).toEqual(["git-status-all", "git-sync-all"])
  })

  it("offers status, sync and commit for the open chat, and no commit for all repos", () => {
    const start = vi.fn()
    const items = gitPaletteItems({ chat: "s1" as SessionId, start })

    expect(items.map((i) => i.id)).toEqual([
      "git-status-chat",
      "git-sync-chat",
      "git-commit-chat",
      "git-status-all",
      "git-sync-all",
    ])

    items.find((i) => i.id === "git-commit-chat")?.run()
    expect(start).toHaveBeenCalledWith({
      action: "commit",
      scope: { _tag: "chat", sessionId: "s1" },
    })
  })
})
