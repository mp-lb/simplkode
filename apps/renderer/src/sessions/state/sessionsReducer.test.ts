import { toSessionSummary, type Session } from "@mp-lb/simplcode-session"
import { describe, expect, it } from "vitest"
import { initialSessionsState } from "./SessionsState"
import { sessionsReducer } from "./sessionsReducer"

const session: Session = {
  id: "s1",
  title: "Fix it",
  providerId: "claude",
  cwd: "/work",
  status: "running",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  providerSessionId: null,
  items: [],
}

describe("sessionsReducer", () => {
  it("adds a loaded session to the list and details", () => {
    const state = sessionsReducer(initialSessionsState, {
      type: "loaded",
      session,
    })

    expect(state.summaries.map((summary) => summary.id)).toEqual(["s1"])
    expect(state.details.s1).toBe(session)
  })

  it("streams item changes into open sessions only", () => {
    const loaded = sessionsReducer(initialSessionsState, {
      type: "loaded",
      session,
    })

    const item = {
      kind: "assistant_message" as const,
      id: "m1",
      text: "Hi",
      streaming: true,
    }

    const state = sessionsReducer(loaded, {
      type: "changed",
      change: { type: "item", sessionId: "s1", item },
    })

    expect(state.details.s1?.items).toEqual([item])

    const unopened = sessionsReducer(initialSessionsState, {
      type: "changed",
      change: { type: "item", sessionId: "s1", item },
    })

    expect(unopened).toBe(initialSessionsState)
  })

  it("updates status in both the list and the open session", () => {
    const loaded = sessionsReducer(initialSessionsState, {
      type: "loaded",
      session,
    })

    const summary = toSessionSummary(session)

    const state = sessionsReducer(loaded, {
      type: "changed",
      change: { type: "summary", summary: { ...summary, status: "idle" } },
    })

    expect(state.summaries[0]?.status).toBe("idle")
    expect(state.details.s1?.status).toBe("idle")
  })
})
