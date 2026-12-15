import type { Draft, SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SidebarProvider } from "@/components/ui/sidebar"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { shortcutSchemeAtom } from "../../shortcuts/shortcutSchemeAtom"
import { sessionsDataContext } from "../data/sessionsDataContext"
import { DraftsContext } from "../drafts/draftsContext"
import { idleKickoffs } from "../kickoff/idleKickoffs"
import { KickoffContext } from "../kickoff/kickoffContext"
import { SessionSidebar } from "./SessionSidebar"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

vi.mock("../tags/usePinnedTags", () => ({
  usePinnedTags: () => [],
}))

vi.mock("../tags/useSavePinnedTags", () => ({
  useSavePinnedTags: () => vi.fn(),
}))

const NOW = "2026-12-05T12:00:00.000Z"

const makeSession = (
  id: string,
  title: string,
  status: Session["status"] = "idle"
): Session =>
  ({
    id: id as SessionId,
    title,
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
  tags: ReadonlyArray<string>,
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
    tags,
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
  text: "draft body",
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

describe("SessionSidebar drafts filtering and Needs attention", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(NOW))
    localStorage.clear()
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })

    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("filters drafts by tag and surfaces hidden open drafts in Needs attention", () => {
    const store = createStore()
    store.set(shortcutSchemeAtom, "pro")
    store.set(tagFilterAtom, { ...noTagFilter, included: ["focus"] })

    const onSelectDraft = vi.fn()

    const sessions = [
      makeSession("focus-chat", "Focus chat"),
      {
        ...makeSession("ci", "Build", "background"),
        waitReasons: ["Check CI"],
      },
      makeSession("waiting-chat", "Waiting chat", "waiting"),
      makeSession("unread-chat", "Unread chat"),
    ]

    const locks = [
      {
        name: "deploy",
        description: "Deploy",
        createdAt: NOW,
        holder: { sessionId: "focus-chat" as SessionId, note: "", since: NOW },
        queue: [{ sessionId: "ci" as SessionId, note: "", since: NOW }],
      },
    ]

    const labels = new Map<SessionId, SessionLabels>([
      makeLabel("ci", ["focus"]),
      makeLabel("focus-chat", ["focus"], { readAt: NOW }),
      makeLabel("waiting-chat", ["other"]),
      makeLabel("unread-chat", ["other"]),
    ])

    const drafts = new Map<string, Draft>([
      [
        "draft:matching",
        makeDraft("draft:matching", {
          title: "Matching draft",
          tags: ["focus"],
        }),
      ],
      [
        "draft:hidden",
        makeDraft("draft:hidden", {
          title: "Hidden draft",
          tags: ["other"],
        }),
      ],
      [
        "draft:due",
        makeDraft("draft:due", {
          title: "Due draft",
          tags: ["other"],
          schedule: { type: "interval", every: 1, unit: "hours" },
          lastLaunchedAt: "2026-12-05T10:00:00.000Z",
        }),
      ],
      [
        "draft:future",
        makeDraft("draft:future", {
          title: "Future draft",
          tags: ["other"],
          schedule: { type: "interval", every: 6, unit: "hours" },
          lastLaunchedAt: "2026-12-05T11:00:00.000Z",
        }),
      ],
    ])

    render(
      <Provider store={store}>
        <sessionsConnectionContext.Provider value={null}>
          <sessionsDataContext.Provider
            value={{ sessions, labels, repos: [], locks }}
          >
            <DraftsContext.Provider
              value={{
                byId: drafts,
                save: vi.fn(),
                remove: vi.fn(),
                deleted: new Set(),
                launched: vi.fn(),
              }}
            >
              <KickoffContext value={idleKickoffs}>
                <SidebarProvider>
                  <SessionSidebar
                    selectedId={null}
                    selectedDraftId={null}
                    onSelect={vi.fn()}
                    onSelectDraft={onSelectDraft}
                  />
                </SidebarProvider>
              </KickoffContext>
            </DraftsContext.Provider>
          </sessionsDataContext.Provider>
        </sessionsConnectionContext.Provider>
      </Provider>
    )

    const ci = screen
      .getByText("Build")
      .closest<HTMLElement>("[data-session-id]")!

    expect(within(ci).queryByText("Check CI")).toBeNull()
    expect(within(ci).queryByText("deploy")).toBeNull()

    const holder = screen
      .getByText("Focus chat")
      .closest<HTMLElement>("[data-session-id]")!

    expect(
      within(holder).getAllByTitle("Holds the lock deploy").length
    ).toBeGreaterThan(0)

    expect(within(ci).getByLabelText("Waiting on background work")).toBeTruthy()

    expect(within(ci).queryByLabelText("Unread")).toBeNull()

    // Hidden open drafts (due + plain) surface in Needs attention alongside
    // waiting and unread sessions; future scheduled draft stays hidden.
    const attentionButton = screen.getByRole("button", {
      name: /Needs attention/i,
    })

    const attentionContainer = attentionButton.parentElement!

    const attentionRowIds = Array.from(
      attentionContainer.querySelectorAll("[data-session-id]")
    ).map((el) => el.getAttribute("data-session-id"))

    expect(attentionRowIds).toEqual([
      "waiting-chat",
      "draft:due",
      "unread-chat",
      "draft:hidden",
    ])

    // Hidden drafts in Needs attention show the draft pencil icon; matching
    // drafts in the Drafts section below do not.
    const hiddenDraftRow = within(attentionContainer)
      .getByText("Hidden draft")
      .closest("[data-session-id]")!

    expect(
      within(hiddenDraftRow as HTMLElement).getByLabelText("Draft")
    ).toBeTruthy()

    const matchingDraftRow = screen
      .getByText("Matching draft")
      .closest("[data-session-id]")!

    expect(
      within(matchingDraftRow as HTMLElement).queryByLabelText("Draft")
    ).toBeNull()

    expect(screen.queryByText("Future draft")).toBeNull()

    // Waiting and unread dots share the same size with distinct semantic colors.
    const waitingDot = screen.getByLabelText("Waiting for you")
    const unreadDot = screen.getByLabelText("Unread")
    expect(waitingDot.className).toContain("bg-waiting")
    expect(waitingDot.className).toContain("size-2")
    expect(unreadDot.className).toContain("bg-unread")
    expect(unreadDot.className).toContain("size-2")

    // Clicking a hidden draft in Needs attention opens it.
    fireEvent.click(screen.getByText("Hidden draft"))
    expect(onSelectDraft).toHaveBeenCalledWith("draft:hidden")
  })
})
