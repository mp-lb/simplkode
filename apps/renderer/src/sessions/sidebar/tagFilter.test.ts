import { describe, expect, it } from "vitest"
import { matchesTagFilter } from "./tagFilter"

const chat = ["bug", "client-x"]

describe("matchesTagFilter", () => {
  it("passes everything with no tags picked", () => {
    expect(matchesTagFilter([], { mode: "all", tags: [] })).toBe(true)
  })

  it("all: has every picked tag", () => {
    expect(matchesTagFilter(chat, { mode: "all", tags: ["bug"] })).toBe(true)
    expect(matchesTagFilter(chat, { mode: "all", tags: ["bug", "wip"] })).toBe(
      false
    )
  })

  it("any: has at least one picked tag", () => {
    expect(matchesTagFilter(chat, { mode: "any", tags: ["bug", "wip"] })).toBe(
      true
    )

    expect(matchesTagFilter(chat, { mode: "any", tags: ["wip"] })).toBe(false)
  })

  it("not: has none of the picked tags", () => {
    expect(matchesTagFilter(chat, { mode: "not", tags: ["wip"] })).toBe(true)
    expect(matchesTagFilter(chat, { mode: "not", tags: ["wip", "bug"] })).toBe(
      false
    )

    expect(matchesTagFilter([], { mode: "not", tags: ["bug"] })).toBe(true)
  })
})
