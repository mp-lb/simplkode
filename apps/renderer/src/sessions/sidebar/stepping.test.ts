import type { SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { stepChat } from "./stepChat"
import { stepSection } from "./stepSection"

const ids = ["a", "b", "c"] as SessionId[]

describe("stepChat", () => {
  it("moves one chat and stops at the ends", () => {
    expect(stepChat(ids, ids[0]!, 1)).toBe("b")
    expect(stepChat(ids, ids[2]!, 1)).toBe("c")
    expect(stepChat(ids, ids[0]!, -1)).toBe("a")
  })

  it("starts at the top going down and the bottom going up", () => {
    expect(stepChat(ids, null, 1)).toBe("a")
    expect(stepChat(ids, null, -1)).toBe("c")
    expect(stepChat([], null, 1)).toBeNull()
  })
})

describe("stepSection", () => {
  it("wraps round the sections with chats", () => {
    expect(stepSection(["active", "archived"], "active", 1)).toBe("archived")
    expect(stepSection(["active", "archived"], "archived", 1)).toBe("active")
    expect(stepSection(["active", "archived"], "active", -1)).toBe("archived")
    expect(stepSection(["working"], null, 1)).toBe("working")
    expect(stepSection([], null, 1)).toBeNull()
  })
})
