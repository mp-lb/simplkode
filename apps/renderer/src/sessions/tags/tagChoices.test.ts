import { describe, expect, it } from "vitest"
import { tagChoices } from "./tagChoices"

const tags = (choices: ReturnType<typeof tagChoices>) =>
  choices.map((choice) => (choice.isNew ? `+${choice.tag}` : choice.tag))

describe("tagChoices", () => {
  const ranked = ["ui", "backend", "build", "rebuild"]

  it("offers every unpicked tag in rank order when nothing is typed", () => {
    expect(tags(tagChoices(ranked, ["backend"], ""))).toEqual([
      "ui",
      "build",
      "rebuild",
    ])
  })

  it("puts an exact match first, then prefixes, then other matches", () => {
    expect(
      tags(tagChoices(["rebuild", "builds", "build"], [], "build"))
    ).toEqual(["build", "builds", "rebuild"])
  })

  it("keeps rank order among matches that fit as well", () => {
    expect(tags(tagChoices(ranked, [], "b"))).toEqual([
      "backend",
      "build",
      "rebuild",
      "+b",
    ])
  })

  it("offers the typed tag as new last when no tag has that name", () => {
    expect(tags(tagChoices(ranked, [], "bui"))).toEqual([
      "build",
      "rebuild",
      "+bui",
    ])
  })

  it("doesn't offer a typed tag that exists or is picked, in any case", () => {
    expect(tags(tagChoices(ranked, [], "BACKEND"))).toEqual(["backend"])
    expect(tags(tagChoices(ranked, ["Docs"], "docs"))).toEqual([])
  })

  it("doesn't offer an invalid typed tag", () => {
    expect(tags(tagChoices(ranked, [], "a b"))).toEqual([])
  })
})
