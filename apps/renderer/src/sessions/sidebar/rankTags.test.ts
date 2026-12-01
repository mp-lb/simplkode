import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { rankTags } from "./rankTags"

const label = (tags: string[], archived = false): SessionLabels => ({
  id: "s" as SessionId,
  snoozedUntil: null,
  archived,
  pinnedAt: null,
  tags,
  readAt: null,
  notes: "",
})

describe("rankTags", () => {
  it("puts the most used tags first, then sorts alphabetically", () => {
    expect(
      rankTags([
        label(["wip", "bug"]),
        label(["wip"]),
        label(["api", "bug"]),
        label(["zed"]),
      ])
    ).toEqual(["bug", "wip", "api", "zed"])
  })

  it("leaves out archived chats", () => {
    expect(rankTags([label(["old"], true), label(["new"])])).toEqual(["new"])
  })
})
