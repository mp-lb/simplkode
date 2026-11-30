import { describe, expect, it } from "vitest"
import { matchesTagFilter, noTagFilter, toggleTag } from "./tagFilter"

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

describe("toggleTag", () => {
  it("shows on click and turns off on another", () => {
    const shown = toggleTag(noTagFilter, "bug", false)
    expect(shown.included).toEqual(["bug"])
    expect(toggleTag(shown, "bug", false)).toMatchObject({ included: [] })
  })

  it("hides on shift-click, from off or shown, and turns off on another", () => {
    const hidden = toggleTag(noTagFilter, "bug", true)
    expect(hidden).toMatchObject({ included: [], excluded: ["bug"] })
    expect(toggleTag(hidden, "bug", true)).toMatchObject({ excluded: [] })
    const shown = toggleTag(noTagFilter, "bug", false)
    expect(toggleTag(shown, "bug", true)).toMatchObject({
      included: [],
      excluded: ["bug"],
    })
  })

  it("turns a hidden tag off on a plain click", () => {
    const hidden = toggleTag(noTagFilter, "bug", true)
    expect(toggleTag(hidden, "bug", false)).toMatchObject({
      included: [],
      excluded: [],
    })
  })
})
