import { describe, expect, it } from "vitest"
import { detectMentionTrigger } from "./detectMentionTrigger"
import { filterMentionItems } from "./filterMentionItems"
import { formatMentionInsertion } from "./formatMentionInsertion"
import { replaceMentionRange } from "./replaceMentionRange"

describe("detectMentionTrigger", () => {
  it("detects $, /, and @ triggers at the caret", () => {
    expect(detectMentionTrigger("use $rev", 8)).toEqual({
      kind: "skill",
      query: "rev",
      rangeStart: 4,
      rangeEnd: 8,
    })

    expect(detectMentionTrigger("/comp", 5)).toEqual({
      kind: "command",
      query: "comp",
      rangeStart: 0,
      rangeEnd: 5,
    })

    expect(detectMentionTrigger("check @src/App", 14)).toEqual({
      kind: "file",
      query: "src/App",
      rangeStart: 6,
      rangeEnd: 14,
    })
  })

  it("ignores currency amounts and slash paths", () => {
    expect(detectMentionTrigger("costs $10k", 10)).toBeNull()
    expect(detectMentionTrigger("price $9.99", 11)).toBeNull()
    expect(detectMentionTrigger("/usr/bin", 8)).toBeNull()
    expect(detectMentionTrigger("/usr/bin", 4)).toBeNull()
  })
})

describe("replaceMentionRange", () => {
  it("swallows a single existing trailing space", () => {
    const result = replaceMentionRange("run $rev please", 4, 8, "$review ")
    expect(result).toEqual({ text: "run $review please", cursor: 12 })
  })
})

describe("filterMentionItems & formatMentionInsertion", () => {
  const skills = [
    {
      name: "review",
      displayName: null,
      description: "Review git diff",
      scope: "user" as const,
    },
    {
      name: "deploy",
      displayName: "ops:deploy",
      description: "Ship release",
      scope: "project" as const,
    },
  ]

  const slashCommands = [
    { name: "compact", description: "Compact context", hint: null },
    { name: "review", description: "Shadowed by skill", hint: null },
  ]

  it("lists slash commands only at message start, while skills remain available everywhere", () => {
    const atStart = filterMentionItems({
      trigger: { kind: "command", query: "", rangeStart: 0, rangeEnd: 1 },
      skills,
      slashCommands,
      files: [],
      folders: [],
    })

    expect(atStart.map((item) => item.id)).toEqual([
      "command:compact",
      "skill:deploy",
      "skill:review",
    ])

    const midPrompt = filterMentionItems({
      trigger: { kind: "command", query: "rev", rangeStart: 6, rangeEnd: 10 },
      skills,
      slashCommands,
      files: [],
      folders: [],
    })

    expect(midPrompt.map((item) => item.id)).toEqual(["skill:review"])
    expect(formatMentionInsertion(midPrompt[0]!)).toBe("$review ")
  })

  it("qualifies file mentions with repo slug when multiple folders are active and quotes spaces", () => {
    const folders = [
      { path: "/work/app", label: "app" },
      { path: "/work/lib", label: "lib" },
    ]

    const items = filterMentionItems({
      trigger: { kind: "file", query: "readme", rangeStart: 0, rangeEnd: 7 },
      skills: [],
      slashCommands: [],
      files: [{ folder: "/work/app", path: "docs/my readme.md", kind: "file" }],
      folders,
    })

    expect(formatMentionInsertion(items[0]!)).toBe('@"app/docs/my readme.md" ')
  })
})
