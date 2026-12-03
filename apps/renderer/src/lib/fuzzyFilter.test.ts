import { describe, expect, it } from "vitest"
import { fuzzyFilter } from "./fuzzyFilter"

const names = ["simplcode", "stackforge", "forum", "berth"]
const same = (name: string) => name

describe("fuzzyFilter", () => {
  it("keeps every item in order for an empty query", () => {
    expect(fuzzyFilter(names, "  ", same)).toEqual(names)
  })

  it("matches letters in order, not just a substring", () => {
    expect(fuzzyFilter(names, "smpl", same)).toEqual(["simplcode"])
  })

  it("puts the best match first", () => {
    expect(fuzzyFilter(names, "for", same)).toEqual(["forum", "stackforge"])
  })

  it("finds items by their keywords", () => {
    const tags: Record<string, string[]> = { berth: ["tasks"] }
    expect(fuzzyFilter(names, "tasks", same, (n) => tags[n] ?? [])).toEqual([
      "berth",
    ])
  })

  it("leaves out items that don't match", () => {
    expect(fuzzyFilter(names, "xyz", same)).toEqual([])
  })
})
