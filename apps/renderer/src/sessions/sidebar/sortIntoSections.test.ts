import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { nextWake } from "./nextWake"
import { sortIntoSections } from "./sortIntoSections"

const now = Date.parse("2026-11-30T12:00:00.000Z")

const session = (id: string, status: Session["status"] = "idle") =>
  ({ id: id as SessionId, status }) as Session

const label = (
  id: string,
  snoozedUntil: string | null,
  archived = false,
  pinnedAt: string | null = null
): [SessionId, SessionLabels] => [
  id as SessionId,
  { id: id as SessionId, snoozedUntil, archived, pinnedAt, tags: [] },
]

const ids = (sessions: ReadonlyArray<Session>) => sessions.map((s) => s.id)

describe("sortIntoSections", () => {
  it("puts running sessions in working, waiting ones in waiting, and the rest in idle", () => {
    const sections = sortIntoSections(
      [session("a"), session("b", "running"), session("c", "waiting")],
      new Map(),
      now
    )

    expect(ids(sections.idle)).toEqual(["a"])
    expect(ids(sections.working)).toEqual(["b"])
    expect(ids(sections.waiting)).toEqual(["c"])
  })

  it("puts snoozed sessions first, soonest to wake first, even while running", () => {
    const sections = sortIntoSections(
      [session("late", "running"), session("soon")],
      new Map([
        label("late", "2026-12-01T09:00:00.000Z"),
        label("soon", "2026-11-30T13:00:00.000Z"),
      ]),
      now
    )

    expect(ids(sections.snoozed)).toEqual(["soon", "late"])
    expect(sections.working).toEqual([])
  })

  it("treats a snooze that has passed as none", () => {
    const sections = sortIntoSections(
      [session("a")],
      new Map([label("a", "2026-11-30T11:00:00.000Z")]),
      now
    )

    expect(ids(sections.idle)).toEqual(["a"])
  })

  it("puts archived sessions in archived, even while running", () => {
    const sections = sortIntoSections(
      [session("a", "running"), session("b")],
      new Map([label("a", null, true)]),
      now
    )

    expect(ids(sections.archived)).toEqual(["a"])
    expect(ids(sections.idle)).toEqual(["b"])
    expect(ids(sections.working)).toEqual([])
  })

  it("puts pinned sessions first, in the order they were pinned, even while running", () => {
    const sections = sortIntoSections(
      [session("late", "running"), session("early"), session("b")],
      new Map([
        label("late", null, false, "2026-11-30T11:00:00.000Z"),
        label("early", null, false, "2026-11-30T10:00:00.000Z"),
      ]),
      now
    )

    expect(ids(sections.pinned)).toEqual(["early", "late"])
    expect(ids(sections.idle)).toEqual(["b"])
    expect(ids(sections.working)).toEqual([])
  })

  it("puts a waiting session in waiting, even when pinned, but not when snoozed", () => {
    const sections = sortIntoSections(
      [session("pinned", "waiting"), session("snoozed", "waiting")],
      new Map([
        label("pinned", null, false, "2026-11-30T10:00:00.000Z"),
        label("snoozed", "2026-12-01T09:00:00.000Z"),
      ]),
      now
    )

    expect(ids(sections.waiting)).toEqual(["pinned"])
    expect(ids(sections.pinned)).toEqual([])
    expect(ids(sections.snoozed)).toEqual(["snoozed"])
  })
})

describe("nextWake", () => {
  it("is the soonest snooze still to end", () => {
    const labels = new Map([
      label("past", "2026-11-30T11:00:00.000Z"),
      label("late", "2026-12-01T09:00:00.000Z"),
      label("soon", "2026-11-30T13:00:00.000Z"),
      label("archived", null, true),
    ])

    expect(nextWake(labels, now)).toBe(Date.parse("2026-11-30T13:00:00.000Z"))
    expect(nextWake(new Map(), now)).toBeNull()
  })
})
