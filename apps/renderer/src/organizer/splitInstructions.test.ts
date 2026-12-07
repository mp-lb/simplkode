import {
  DEFAULT_ORGANIZER_INSTRUCTIONS,
  organizerLabelStyles,
  organizerTagSchemes,
} from "@mp-lb/simplkode-app"
import { describe, expect, it } from "vitest"
import { joinInstructions } from "./joinInstructions"
import { splitInstructions } from "./splitInstructions"

describe("splitInstructions", () => {
  it("splits the label paragraph from the tag paragraphs", () => {
    expect(
      splitInstructions("Short labels.\n\nTag by client.\n\nNo more than 2.")
    ).toEqual({
      labels: "Short labels.",
      tags: "Tag by client.\n\nNo more than 2.",
    })
  })

  it("treats one paragraph as the labels", () => {
    expect(splitInstructions("Short labels.")).toEqual({
      labels: "Short labels.",
      tags: "",
    })
  })

  it("finds the default's presets, so they show as picked", () => {
    const { labels, tags } = splitInstructions(DEFAULT_ORGANIZER_INSTRUCTIONS)
    expect(organizerLabelStyles.find((s) => s.text === labels)?.id).toBe(
      "playful"
    )

    expect(organizerTagSchemes.find((s) => s.text === tags)?.id).toBe("work")
  })
})

describe("joinInstructions", () => {
  it("joins the paragraphs, leaving out a blank one", () => {
    expect(joinInstructions("Short labels.", "Tag by client.")).toBe(
      "Short labels.\n\nTag by client."
    )

    expect(joinInstructions("", "Tag by client.")).toBe("Tag by client.")
  })
})
