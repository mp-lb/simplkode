import type { DraftContent } from "@mp-lb/simplcode-app"
import { ProviderId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { startsDraft } from "./startsDraft"

const empty: DraftContent = {
  sessionId: null,
  title: null,
  text: "",
  attachments: [],
  model: null,
  access: null,
  tags: [],
  notes: "",
  pinned: false,
  repoIds: [],
  worktrees: false,
  userSet: [],
  schedule: null,
}

describe("startsDraft", () => {
  it("isn't started by setup alone, such as switching to a quick chat", () => {
    expect(
      startsDraft({
        ...empty,
        model: { provider: ProviderId.make("openai"), model: "gpt-5" },
        access: "full",
        tags: ["inherited"],
        userSet: ["model", "repos", "worktrees"],
      })
    ).toBe(false)
  })

  it("is started by something the user wrote or did", () => {
    expect(startsDraft({ ...empty, text: "Hi" })).toBe(true)
    expect(startsDraft({ ...empty, title: "Label" })).toBe(true)
    expect(startsDraft({ ...empty, notes: "note" })).toBe(true)
    expect(startsDraft({ ...empty, pinned: true })).toBe(true)
  })

  it("isn't started by whitespace", () => {
    expect(startsDraft({ ...empty, text: "  \n" })).toBe(false)
  })
})
