import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { countAgents } from "./countAgents"

const now = Date.parse("2026-12-04T12:00:00.000Z")

const session = (id: string, status: Session["status"] = "idle") =>
  ({ id: id as SessionId, status }) as Session

const label = (
  id: string,
  snoozedUntil: string | null,
  archived = false,
  pinnedAt: string | null = null
): [SessionId, SessionLabels] => [
  id as SessionId,
  {
    id: id as SessionId,
    snoozedUntil,
    archived,
    archivedAt: null,
    pinnedAt,
    pinPosition: null,
    tags: [],
    readAt: null,
    notes: "",
    snoozeNote: "",
    repos: [],
  },
]

describe("countAgents", () => {
  it("counts working, waiting, idle and snoozed agents, leaving out archived ones", () => {
    const counts = countAgents(
      [
        session("a", "running"),
        session("b", "background"),
        session("c"),
        session("d", "waiting"),
        session("e", "running"),
        session("f"),
      ],
      new Map([label("e", "2026-12-04T13:00:00.000Z"), label("f", null, true)]),
      now,
      new Set()
    )

    expect(counts).toEqual({
      working: 1,
      workingSubagents: 0,
      waiting: 1,
      idle: 2,
      snoozed: 1,
    })
  })

  it("counts a passed snooze as none, and pinned agents by their state", () => {
    const counts = countAgents(
      [session("a", "running"), session("b")],
      new Map([
        label("a", null, false, "2026-12-01T00:00:00.000Z"),
        label("b", "2026-12-04T11:00:00.000Z"),
      ]),
      now,
      new Set()
    )

    expect(counts).toEqual({
      working: 1,
      workingSubagents: 0,
      waiting: 0,
      idle: 1,
      snoozed: 0,
    })
  })

  it("includes working children even while their parent waits, and respects lock queues", () => {
    const counts = countAgents(
      [
        { ...session("a", "background"), workingSubagents: 2 },
        { ...session("b", "running"), workingSubagents: 1 },
        session("c"),
        { ...session("d"), workingSubagents: 3 },
      ],
      new Map([label("d", null, true)]),
      now,
      new Set([session("b").id, session("c").id])
    )

    expect(counts).toEqual({
      working: 4,
      workingSubagents: 3,
      waiting: 2,
      idle: 0,
      snoozed: 0,
    })
  })
})
