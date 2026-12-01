import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { countTags, rankTags } from "./rankTags"

const label = (tags: string[], archived = false): SessionLabels => ({
  id: "s" as SessionId,
  snoozedUntil: null,
  archived,
  pinnedAt: null,
  pinPosition: null,
  tags,
  readAt: null,
  notes: "",
})

describe("countTags", () => {
  it("counts the chats with each tag, leaving out archived ones", () => {
    const counts = countTags([
      label(["a", "b"]),
      label(["a"]),
      label(["a", "old"], true),
    ])

    expect([...counts]).toEqual([
      ["a", 2],
      ["b", 1],
    ])
  })
})

describe("rankTags", () => {
  it("puts the most used tags first, then sorts alphabetically", () => {
    const counts = countTags([
      label(["wip", "bug"]),
      label(["wip"]),
      label(["api", "bug"]),
      label(["zed"]),
    ])

    expect(rankTags(counts)).toEqual(["bug", "wip", "api", "zed"])
  })
})
