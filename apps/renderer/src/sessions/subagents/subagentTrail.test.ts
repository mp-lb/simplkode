import { SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { openInTrail } from "./subagentTrail"

const a = SessionId.make("a")
const b = SessionId.make("b")
const c = SessionId.make("c")

describe("openInTrail", () => {
  it("opens a session's subagent as the only one", () => {
    expect(openInTrail([], 0, a)).toEqual([a])
    expect(openInTrail([a, b], 0, c)).toEqual([c])
  })

  it("nests a subagent's own subagent", () => {
    expect(openInTrail([a], 1, b)).toEqual([a, b])
  })

  it("replaces what was open deeper", () => {
    expect(openInTrail([a, b, c], 1, c)).toEqual([a, c])
  })
})
