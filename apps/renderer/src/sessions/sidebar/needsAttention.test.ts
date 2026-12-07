import type { Session } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { needsAttention } from "./needsAttention"

const replied = (status: Session["status"]) => ({
  status,
  lastReplyAt: "2026-12-07T10:00:00.000Z",
})

describe("needsAttention", () => {
  it("flags sessions waiting on the user, and unread ones that stopped working", () => {
    expect(needsAttention(replied("waiting"), { readAt: null })).toBe(true)
    expect(needsAttention(replied("idle"), { readAt: null })).toBe(true)
    expect(needsAttention(replied("failed"), { readAt: null })).toBe(true)
  })

  it("leaves out unread sessions that are still working", () => {
    expect(needsAttention(replied("running"), { readAt: null })).toBe(false)
    expect(needsAttention(replied("background"), { readAt: null })).toBe(false)
  })
})
