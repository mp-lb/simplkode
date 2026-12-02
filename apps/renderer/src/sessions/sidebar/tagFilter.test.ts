import { describe, expect, it } from "vitest"
import {
  clickTag,
  cycleTagFilter,
  filterByTag,
  matchesTagFilter,
  noTagFilter,
} from "./tagFilter"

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

describe("clickTag", () => {
  it("click shows only that tag, and clears on the only tag", () => {
    const one = clickTag(noTagFilter, "bug", "only")
    expect(one.included).toEqual(["bug"])

    const other = clickTag(
      { ...noTagFilter, included: ["bug", "wip"], excluded: ["x"] },
      "client",
      "only"
    )

    expect(other).toMatchObject({ included: ["client"], excluded: [] })
    expect(clickTag(one, "bug", "only")).toMatchObject({
      included: [],
      excluded: [],
    })
  })

  it("mod-click adds or removes, keeping the rest", () => {
    const two = clickTag(clickTag(noTagFilter, "bug", "only"), "wip", "add")
    expect(two.included).toEqual(["bug", "wip"])
    expect(clickTag(two, "bug", "add").included).toEqual(["wip"])
  })

  it("shift-click hides or un-hides, keeping the rest", () => {
    const shown = clickTag(noTagFilter, "bug", "only")
    const hidden = clickTag(shown, "wip", "hide")
    expect(hidden).toMatchObject({ included: ["bug"], excluded: ["wip"] })
    expect(clickTag(hidden, "wip", "hide")).toMatchObject({ excluded: [] })
    expect(clickTag(shown, "bug", "hide")).toMatchObject({
      included: [],
      excluded: ["bug"],
    })
  })
})

describe("filterByTag", () => {
  it("shows just the tag with no filter on", () => {
    expect(filterByTag(noTagFilter, "bug").included).toEqual(["bug"])
  })

  it("adds the tag to a filter that's on, showing it if it was hidden", () => {
    const on = { ...noTagFilter, included: ["wip"], excluded: ["bug"] }
    expect(filterByTag(on, "client")).toMatchObject({
      included: ["wip", "client"],
      excluded: ["bug"],
    })

    expect(filterByTag(on, "bug")).toMatchObject({
      included: ["wip", "bug"],
      excluded: [],
    })

    expect(filterByTag(on, "wip")).toBe(on)
  })
})

describe("cycleTagFilter", () => {
  const tags = ["bug", "client", "wip"]

  it("starts at the first tag", () => {
    expect(cycleTagFilter(noTagFilter, tags).included).toEqual(["bug"])
  })

  it("moves one shown tag to the next, then past the last to no filter", () => {
    const on = (tag: string) => ({ ...noTagFilter, included: [tag] })
    expect(cycleTagFilter(on("bug"), tags).included).toEqual(["client"])
    expect(cycleTagFilter(on("wip"), tags).included).toEqual([])
  })

  it("narrows several shown tags to the first of them", () => {
    const several = { ...noTagFilter, included: ["wip", "client"] }
    expect(cycleTagFilter(several, tags).included).toEqual(["client"])
  })

  it("goes backwards, starting at the last tag", () => {
    const on = (...included: string[]) => ({ ...noTagFilter, included })
    expect(cycleTagFilter(noTagFilter, tags, -1).included).toEqual(["wip"])
    expect(cycleTagFilter(on("bug"), tags, -1).included).toEqual([])
    expect(cycleTagFilter(on("client"), tags, -1).included).toEqual(["bug"])
    expect(cycleTagFilter(on("bug", "client"), tags, -1).included).toEqual([
      "client",
    ])
  })

  it("clears hidden tags as if they'd never been set", () => {
    const hidden = { ...noTagFilter, included: ["client"], excluded: ["bug"] }
    expect(cycleTagFilter(hidden, tags)).toMatchObject({
      included: ["wip"],
      excluded: [],
    })

    expect(
      cycleTagFilter({ ...noTagFilter, excluded: ["bug"] }, tags)
    ).toMatchObject({ included: ["bug"], excluded: [] })
  })
})
