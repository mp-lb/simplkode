import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { nextWake } from "./nextWake"
import { sortIntoSections } from "./sortIntoSections"

const now = Date.parse("2026-11-30T12:00:00.000Z")

const session = (
  id: string,
  status: Session["status"] = "idle",
  lastReplyAt: string | null = null,
  createdAt = "2026-11-30T00:00:00.000Z",
  lastMessagedAt: string | null = null
) =>
  ({
    id: id as SessionId,
    status,
    lastReplyAt,
    lastMessagedAt,
    createdAt,
  }) as Session

const label = (
  id: string,
  snoozedUntil: string | null,
  archived = false,
  pinnedAt: string | null = null,
  archivedAt: string | null = archived ? "2026-11-30T11:00:00.000Z" : null
): [SessionId, SessionLabels] => [
  id as SessionId,
  {
    id: id as SessionId,
    snoozedUntil,
    archived,
    archivedAt,
    pinnedAt,
    pinPosition: pinnedAt === null ? null : Date.parse(pinnedAt),
    tags: [],
    readAt: null,
    notes: "",
    snoozeNote: "",
    repos: [],
  },
]

const ids = (sessions: ReadonlyArray<Session>) => sessions.map((s) => s.id)

describe("sortIntoSections", () => {
  it("gives quick chats their own section, running or not, unless pinned, snoozed or archived", () => {
    const quick = new Set(["q1", "q2", "q3", "q4", "q5"])

    const sections = sortIntoSections(
      [
        session("a"),
        session("q1", "running", null, "2026-11-30T01:00:00.000Z"),
        session("q2", "idle", null, "2026-11-30T02:00:00.000Z"),
        session("q3"),
        session("q4"),
        session("q5"),
      ],
      new Map([
        label("q3", null, false, "2026-11-30T10:00:00.000Z"),
        label("q4", "2026-12-01T09:00:00.000Z"),
        label("q5", null, true),
      ]),
      now,
      new Set(),
      (s) => quick.has(s.id)
    )

    expect(ids(sections.quickChats)).toEqual(["q2", "q1"])
    expect(ids(sections.idle)).toEqual(["a"])
    expect(ids(sections.working)).toEqual([])
    expect(ids(sections.pinned)).toEqual(["q3"])
    expect(ids(sections.snoozed)).toEqual(["q4"])
    expect(ids(sections.archived)).toEqual(["q5"])
  })

  it("puts running sessions in working and the rest, waiting ones too, in idle", () => {
    const sections = sortIntoSections(
      [session("a"), session("b", "running"), session("c", "waiting")],
      new Map(),
      now,
      new Set()
    )

    // Waiting on the user comes first.
    expect(ids(sections.idle)).toEqual(["c", "a"])
    expect(ids(sections.working)).toEqual(["b"])
  })

  it("puts sessions in line for a lock in waiting, unless they're running", () => {
    const sections = sortIntoSections(
      [session("a"), session("b"), session("c", "running")],
      new Map([label("d", "2026-12-01T00:00:00.000Z")]),
      now,
      new Set(),
      () => false,
      new Set(["b", "c", "d"] as SessionId[])
    )

    expect(ids(sections.waiting)).toEqual(["b"])
    expect(ids(sections.working)).toEqual(["c"])
    expect(ids(sections.idle)).toEqual(["a"])
  })

  it("keeps a request for the user visible even with a queued lock", () => {
    const sections = sortIntoSections(
      [session("a", "waiting")],
      new Map(),
      0,
      new Set(),
      undefined,
      new Set([session("a").id])
    )

    expect(ids(sections.idle)).toEqual(["a"])
  })

  it("puts sessions waiting on background work in waiting", () => {
    const sections = sortIntoSections(
      [session("a"), session("b", "background")],
      new Map(),
      now,
      new Set()
    )

    expect(ids(sections.idle)).toEqual(["a"])
    expect(ids(sections.waiting)).toEqual(["b"])
  })

  it("puts snoozed sessions first, soonest to wake first, even while running", () => {
    const sections = sortIntoSections(
      [session("late", "running"), session("soon")],
      new Map([
        label("late", "2026-12-01T09:00:00.000Z"),
        label("soon", "2026-11-30T13:00:00.000Z"),
      ]),
      now,
      new Set()
    )

    expect(ids(sections.snoozed)).toEqual(["soon", "late"])
    expect(sections.working).toEqual([])
  })

  it("treats a snooze that has passed as none", () => {
    const sections = sortIntoSections(
      [session("a")],
      new Map([label("a", "2026-11-30T11:00:00.000Z")]),
      now,
      new Set()
    )

    expect(ids(sections.idle)).toEqual(["a"])
  })

  it("puts archived sessions in archived, even while running", () => {
    const sections = sortIntoSections(
      [session("a", "running"), session("b")],
      new Map([label("a", null, true)]),
      now,
      new Set()
    )

    expect(ids(sections.archived)).toEqual(["a"])
    expect(ids(sections.idle)).toEqual(["b"])
    expect(ids(sections.working)).toEqual([])
  })

  it("puts archived sessions with a worktree cleanup job in cleanup", () => {
    const [cleaningId, cleaning] = label("cleaning", null, true)
    const [stuckId, stuck] = label("stuck", null, true)

    const sections = sortIntoSections(
      [session("cleaning"), session("stuck"), session("done")],
      new Map([
        [cleaningId, cleaning],
        [stuckId, stuck],
        label("done", null, true),
      ]),
      now,
      new Set([cleaningId, stuckId])
    )

    expect(ids(sections.cleanup)).toEqual(["cleaning", "stuck"])
    expect(ids(sections.archived)).toEqual(["done"])
  })

  it("sorts archived sessions by archive date, most recently archived first", () => {
    const sections = sortIntoSections(
      [
        session(
          "olderChatArchivedLater",
          "idle",
          null,
          "2026-11-01T00:00:00.000Z"
        ),
        session(
          "newerChatArchivedEarlier",
          "idle",
          null,
          "2026-11-29T00:00:00.000Z"
        ),
        session("legacyWithoutDate", "idle", null, "2026-11-30T00:00:00.000Z"),
      ],
      new Map([
        label(
          "olderChatArchivedLater",
          null,
          true,
          null,
          "2026-12-01T10:00:00.000Z"
        ),
        label(
          "newerChatArchivedEarlier",
          null,
          true,
          null,
          "2026-11-30T10:00:00.000Z"
        ),
        label("legacyWithoutDate", null, true, null, null),
      ]),
      now,
      new Set()
    )

    expect(ids(sections.archived)).toEqual([
      "olderChatArchivedLater",
      "newerChatArchivedEarlier",
      "legacyWithoutDate",
    ])
  })

  it("puts pinned sessions first, in the order they were pinned, even while running", () => {
    const sections = sortIntoSections(
      [session("late", "running"), session("early"), session("b")],
      new Map([
        label("late", null, false, "2026-11-30T11:00:00.000Z"),
        label("early", null, false, "2026-11-30T10:00:00.000Z"),
      ]),
      now,
      new Set()
    )

    expect(ids(sections.pinned)).toEqual(["early", "late"])
    expect(ids(sections.idle)).toEqual(["b"])
    expect(ids(sections.working)).toEqual([])
  })

  it("keeps a pinned session in pinned even when it needs attention, and a snoozed one in snoozed", () => {
    const sections = sortIntoSections(
      [session("pinned", "waiting"), session("snoozed", "waiting")],
      new Map([
        label("pinned", null, false, "2026-11-30T10:00:00.000Z"),
        label("snoozed", "2026-12-01T09:00:00.000Z"),
      ]),
      now,
      new Set()
    )

    expect(ids(sections.pinned)).toEqual(["pinned"])
    expect(ids(sections.idle)).toEqual([])
    expect(ids(sections.snoozed)).toEqual(["snoozed"])
  })

  it("keeps unread sessions in idle, or working while they run, without moving them up", () => {
    const read = "2026-11-30T11:00:00.000Z"
    const reply = "2026-11-30T11:30:00.000Z"

    const sections = sortIntoSections(
      [
        session("unread", "idle", reply, "2026-11-29T00:00:00.000Z"),
        session("busy", "running", reply),
        session("seen", "idle", reply),
        session("blocked", "waiting"),
      ],
      new Map([
        [
          "seen" as SessionId,
          { ...label("seen", null)[1], readAt: "2026-11-30T11:45:00.000Z" },
        ],
        ["unread" as SessionId, { ...label("unread", null)[1], readAt: read }],
      ]),
      now,
      new Set()
    )

    expect(ids(sections.working)).toEqual(["busy"])
    // Waiting first; unread ones keep their place, newest first.
    expect(ids(sections.idle)).toEqual(["blocked", "seen", "unread"])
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

  it("puts the newest chats first, by when they were made", () => {
    const sections = sortIntoSections(
      [
        session("old", "idle", null, "2026-11-01T00:00:00.000Z"),
        session("new", "idle", null, "2026-11-29T00:00:00.000Z"),
      ],
      new Map(),
      now,
      new Set()
    )

    expect(ids(sections.idle)).toEqual(["new", "old"])
  })

  it("puts the chats last messaged first, falling back to when they were made", () => {
    const sections = sortIntoSections(
      [
        session("new", "idle", null, "2026-11-29T00:00:00.000Z"),
        session(
          "messaged",
          "idle",
          // An agent's later reply doesn't count.
          "2026-11-30T11:00:00.000Z",
          "2026-11-01T00:00:00.000Z",
          "2026-11-29T12:00:00.000Z"
        ),
        session(
          "old",
          "idle",
          "2026-11-30T11:00:00.000Z",
          "2026-11-02T00:00:00.000Z"
        ),
      ],
      new Map(),
      now,
      new Set()
    )

    expect(ids(sections.idle)).toEqual(["messaged", "new", "old"])
  })
})
