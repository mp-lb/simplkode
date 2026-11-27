import { describe, expect, it } from "vitest"
import { toggleAnswer } from "./toggleAnswer"

describe("toggleAnswer", () => {
  it("replaces the answer of a single-choice question", () => {
    expect(toggleAnswer(["A"], "B", false)).toEqual(["B"])
  })

  it("adds and removes answers of a multiple-choice question", () => {
    expect(toggleAnswer(["A"], "B", true)).toEqual(["A", "B"])
    expect(toggleAnswer(["A", "B"], "A", true)).toEqual(["B"])
  })
})
