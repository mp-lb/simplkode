import { describe, expect, it } from "vitest"
import { rankRecent, type RecentUse } from "./rankRecent"

// Uses a day apart, the first given the newest.
const daily = (...names: ReadonlyArray<ReadonlyArray<string>>): RecentUse[] =>
  names.map((n, i) => ({
    createdAt: new Date(Date.UTC(2026, 0, 31 - i)).toISOString(),
    names: n,
  }))

describe("rankRecent", () => {
  it("gives nothing for no sessions", () => {
    expect(rankRecent([])).toEqual([])
  })

  it("gives at most three, the most used first", () => {
    const uses = daily(["a"], ["b"], ["b"], ["c"], ["c"], ["c"], ["d"])

    expect(rankRecent(uses)).toEqual(["c", "b", "a"])
  })

  it("keeps a name used often over ones used once lately", () => {
    const uses = daily(["x"], ["y"], ["z"], ["main"], ["main"], ["main"])

    expect(rankRecent(uses)[0]).toBe("main")
  })

  it("breaks ties by the one used last", () => {
    expect(rankRecent(daily(["a"], ["b"]))).toEqual(["a", "b"])
  })

  it("orders by when sessions started, whatever order they come in", () => {
    expect(rankRecent([...daily(["a"], ["b"])].reverse())).toEqual(["a", "b"])
  })

  it("counts a name once per session", () => {
    expect(rankRecent(daily(["a", "a", "a"], ["b"], ["b"]))).toEqual(["b", "a"])
  })

  it("ignores sessions past the newest fifty", () => {
    const uses = daily(...Array.from({ length: 50 }, () => ["new"]), ["old"])

    expect(rankRecent(uses)).toEqual(["new"])
  })
})
