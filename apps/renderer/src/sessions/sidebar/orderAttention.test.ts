import type { Draft, SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { describe, expect, it } from "vitest"
import { orderAttention } from "./orderAttention"

const NOW = Date.parse("2026-12-05T12:00:00.000Z")

const makeSession = (id: string, status: Session["status"] = "idle"): Session =>
  ({
    id: id as SessionId,
    title: id,
    provider: "claude",
    model: null,
    status,
    cwd: null,
    createdAt: "2026-12-05T09:00:00.000Z",
    lastReplyAt: "2026-12-05T10:00:00.000Z",
    lastMessagedAt: "2026-12-05T09:30:00.000Z",
    subagents: [],
  }) as unknown as Session

const makeLabel = (
  id: string,
  overrides: Partial<SessionLabels> = {}
): [SessionId, SessionLabels] => [
  id as SessionId,
  {
    id: id as SessionId,
    snoozedUntil: null,
    archived: false,
    archivedAt: null,
    pinnedAt: null,
    pinPosition: null,
    tags: [],
    readAt: null,
    notes: "",
    snoozeNote: "",
    repos: [],
    ...overrides,
  },
]

const makeDraft = (id: string, overrides: Partial<Draft> = {}): Draft => ({
  id,
  sessionId: null,
  title: id,
  text: "hello",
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
  lastLaunchedAt: null,
  madeWorktrees: [],
  createdBy: null,
  agentSavedAt: null,
  createdAt: "2026-12-05T09:00:00.000Z",
  updatedAt: "2026-12-05T10:00:00.000Z",
  ...overrides,
})

describe("orderAttention", () => {
  it("keeps held first, then waiting, woken/due, unread, and open drafts", () => {
    const held = makeSession("held")
    const unread = makeSession("unread")
    const woken = makeSession("woken")
    const waiting = makeSession("waiting", "waiting")
    const plainDraft = makeDraft("draft:plain")

    const dueDraft = makeDraft("draft:due", {
      schedule: { type: "interval", every: 1, unit: "hours" },
      lastLaunchedAt: "2026-12-05T10:00:00.000Z",
    })

    const labels = new Map<SessionId, SessionLabels>([
      makeLabel("woken", { snoozedUntil: "2026-12-05T11:00:00.000Z" }),
    ])

    const ids = orderAttention({
      held,
      sessions: [unread, woken, waiting],
      drafts: [plainDraft, dueDraft],
      labels,
      now: NOW,
    }).map((item) =>
      item.kind === "session" ? item.session.id : item.draft.id
    )

    expect(ids).toEqual([
      "held",
      "waiting",
      "woken",
      "draft:due",
      "unread",
      "draft:plain",
    ])
  })
})
