import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it, vi } from "vitest"
import { gitPaletteItems } from "./gitPaletteItems"

describe("gitPaletteItems", () => {
  it("offers all repos without an open chat with repos", () => {
    const ids = gitPaletteItems({ chat: null, open: () => {} }).map((i) => i.id)

    expect(ids).toEqual(["git-all"])
  })

  it("offers the open chat's repos first, opening the dialog on them", () => {
    const open = vi.fn()
    const items = gitPaletteItems({ chat: "s1" as SessionId, open })

    expect(items.map((i) => i.id)).toEqual(["git-chat", "git-all"])
    items[0]?.run()
    expect(open).toHaveBeenCalledWith({ _tag: "chat", sessionId: "s1" })
  })
})
