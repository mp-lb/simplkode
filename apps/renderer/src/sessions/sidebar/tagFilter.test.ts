import { describe, expect, it } from "vitest"
import { cycleTag, matchesTagFilter, noTagFilter } from "./tagFilter"

const chat = ["bug", "client-x"]

describe("matchesTagFilter", () => {
  it("passes everything with nothing picked", () => {
    expect(matchesTagFilter([], noTagFilter)).toBe(true)
  })

  it("any: has at least one included tag", () => {
    const filter = { ...noTagFilter, included: ["bug", "wip"] }
    expect(matchesTagFilter(chat, filter)).toBe(true)
    expect(matchesTagFilter(["wipe"], filter)).toBe(false)
  })

  it("all: has every included tag", () => {
    const filter = {
      ...noTagFilter,
      included: ["bug", "wip"],
      match: "all" as const,
    }

    expect(matchesTagFilter(chat, filter)).toBe(false)
    expect(matchesTagFilter([...chat, "wip"], filter)).toBe(true)
  })

  it("hides chats with an excluded tag, whatever is included", () => {
    const filter = { ...noTagFilter, included: ["bug"], excluded: ["client-x"] }
    expect(matchesTagFilter(chat, filter)).toBe(false)
    expect(matchesTagFilter(["bug"], filter)).toBe(true)
    expect(matchesTagFilter([], { ...noTagFilter, excluded: ["bug"] })).toBe(
      true
    )
  })
})

describe("cycleTag", () => {
  it("goes off, included, excluded, off", () => {
    const included = cycleTag(noTagFilter, "bug")
    expect(included.included).toEqual(["bug"])
    const excluded = cycleTag(included, "bug")
    expect(excluded).toMatchObject({ included: [], excluded: ["bug"] })
    expect(cycleTag(excluded, "bug")).toMatchObject({
      included: [],
      excluded: [],
    })
  })
})
