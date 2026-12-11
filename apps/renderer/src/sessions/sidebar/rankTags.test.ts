import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { countTags, rankTags } from "./rankTags"

const now = Date.parse("2026-12-02T12:00:00.000Z")

const label = (
  tags: string[],
  archived = false,
  snoozedUntil: string | null = null
): SessionLabels => ({
  id: "s" as SessionId,
  snoozedUntil,
  archived,
  archivedAt: null,
  pinnedAt: null,
  pinPosition: null,
  tags,
  readAt: null,
  notes: "",
  snoozeNote: "",
  repos: [],
})

describe("countTags", () => {
  it("counts the chats with each tag, leaving out archived ones", () => {
    const counts = countTags(
      [label(["a", "b"]), label(["a"]), label(["a", "old"], true)],
      now
    )

    expect([...counts]).toEqual([
      ["a", 2],
      ["b", 1],
    ])
  })
})

describe("countTags with snoozed chats", () => {
  it("offers their tags without counting them", () => {
    const later = "2026-12-03T09:00:00.000Z"

    const counts = countTags(
      [label(["a", "nap"], false, later), label(["a"])],
      now
    )

    expect([...counts]).toEqual([
      ["a", 1],
      ["nap", 0],
    ])
  })
})

describe("rankTags", () => {
  it("puts the most used tags first, then sorts alphabetically", () => {
    const counts = countTags(
      [
        label(["wip", "bug"]),
        label(["wip"]),
        label(["api", "bug"]),
        label(["zed"]),
      ],
      now
    )

    expect(rankTags(counts)).toEqual(["bug", "wip", "api", "zed"])
  })
})

describe("rankTags with pinned tags", () => {
  it("puts them first, in their order, even with no chats", () => {
    const counts = countTags([label(["wip", "bug"]), label(["wip"])], now)

    expect(rankTags(counts, ["empty", "bug"])).toEqual(["empty", "bug", "wip"])
  })
})

describe("rankTags with repos", () => {
  it("puts repos after pinned tags and before other tags", () => {
    const counts = countTags(
      [label(["wip", "app"]), label(["wip"]), label(["api"])],
      now
    )

    expect(rankTags(counts, ["api"], new Set(["app"]))).toEqual([
      "api",
      "app",
      "wip",
    ])
  })
})
