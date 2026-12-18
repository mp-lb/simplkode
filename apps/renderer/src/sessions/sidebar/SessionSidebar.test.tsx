import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { createStore, Provider } from "jotai"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SidebarProvider } from "@/components/ui/sidebar"
import type { SessionsConnection } from "../../server/SessionsConnection"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { shortcutSchemeAtom } from "../../shortcuts/shortcutSchemeAtom"
import { SnoozeDialog } from "../snooze/SnoozeDialog"
import { sessionsDataContext } from "../data/sessionsDataContext"
import { idleKickoffs } from "../kickoff/idleKickoffs"
import { KickoffContext } from "../kickoff/kickoffContext"
import { renameAtom } from "../title/renameAtom"
import { moveSessionAtom } from "./moveSessionAtom"
import { SessionSidebar } from "./SessionSidebar"
import { noTagFilter } from "./tagFilter"
import { tagFilterAtom } from "./tagFilterAtom"

vi.mock("../tags/usePinnedTags", () => ({
  usePinnedTags: () => [],
}))

vi.mock("../tags/useSavePinnedTags", () => ({
  useSavePinnedTags: () => vi.fn(),
}))

const REPLY_AT = "2026-12-05T10:00:00.000Z"
const READ_AT = "2026-12-05T11:00:00.000Z"

const makeSession = (id: string, title: string): Session =>
  ({
    id: id as SessionId,
    title,
    provider: "claude",
    model: null,
    status: "idle",
    cwd: null,
    createdAt: "2026-12-05T09:00:00.000Z",
    lastReplyAt: REPLY_AT,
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

function Harness({
  initialSessions,
  initialLabels,
}: {
  initialSessions: ReadonlyArray<Session>
  initialLabels: ReadonlyMap<SessionId, SessionLabels>
}) {
  const [selectedId, setSelectedId] = useState<SessionId | null>(null)
  const [labels, setLabels] = useState(initialLabels)

  // Mirrors the live app: opening a chat marks it read.
  const selectSession = (id: SessionId | null) => {
    setSelectedId(id)
    if (id === null) return

    setLabels((current) => {
      const existing = current.get(id)
      if (!existing) return current
      const next = new Map(current)
      next.set(id, { ...existing, readAt: READ_AT })
      return next
    })
  }

  const connection = {
    client: { providers: () => Stream.never },
    app: {
      archive: ({ id, archived }: { id: SessionId; archived: boolean }) =>
        Effect.sync(() => {
          setLabels((current) => {
            const existing = current.get(id)
            if (!existing) return current
            const next = new Map(current)
            next.set(id, {
              ...existing,
              archived,
              archivedAt: archived ? READ_AT : null,
            })

            return next
          })
        }),
      snooze: ({ id, until }: { id: SessionId; until: string }) =>
        Effect.sync(() => {
          setLabels((current) => {
            const existing = current.get(id)
            if (!existing) return current
            const next = new Map(current)
            next.set(id, { ...existing, snoozedUntil: until })
            return next
          })
        }),
    },
  } as unknown as SessionsConnection

  return (
    <sessionsConnectionContext.Provider value={connection}>
      <sessionsDataContext.Provider
        value={{ sessions: initialSessions, labels, repos: [], locks: [] }}
      >
        <KickoffContext value={idleKickoffs}>
          <SidebarProvider>
            <SnoozeDialog />
            <SessionSidebar
              selectedId={selectedId}
              selectedDraftId={null}
              onSelect={selectSession}
              onSelectDraft={vi.fn()}
            />
          </SidebarProvider>
        </KickoffContext>
      </sessionsDataContext.Provider>
    </sessionsConnectionContext.Provider>
  )
}

function renderSidebar() {
  const store = createStore()
  store.set(shortcutSchemeAtom, "pro")
  store.set(tagFilterAtom, { ...noTagFilter, included: ["focus"] })

  const sessions = [
    makeSession("work-1", "Work chat"),
    makeSession("attn-1", "Attention 1"),
    makeSession("attn-2", "Attention 2"),
    makeSession("attn-3", "Attention 3"),
  ]

  const labels = new Map<SessionId, SessionLabels>([
    makeLabel("work-1", ["focus"], { readAt: READ_AT }),
    makeLabel("attn-1", ["other"]),
    makeLabel("attn-2", ["other"]),
    makeLabel("attn-3", ["other"]),
  ])

  const rendered = render(
    <Provider store={store}>
      <Harness initialSessions={sessions} initialLabels={labels} />
    </Provider>
  )

  return { store, ...rendered }
}

const attentionIds = () =>
  Array.from(document.querySelectorAll("[data-session-id]"))
    .map((el) => el.getAttribute("data-session-id"))
    .filter((id): id is string => id !== null && id.startsWith("attn-"))

const selectedRowId = () =>
  document
    .querySelector("[data-session-id] [data-active]")
    ?.closest("[data-session-id]")
    ?.getAttribute("data-session-id") ?? null

describe("SessionSidebar needs attention hold", () => {
  beforeEach(() => {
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
    vi.restoreAllMocks()
  })

  it("opens the snooze dialog for the selected chat with Ctrl+Shift+E", async () => {
    renderSidebar()
    fireEvent.click(screen.getByText("Attention 1"))
    fireEvent.keyDown(document, {
      key: "E",
      code: "KeyE",
      ctrlKey: true,
      shiftKey: true,
    })

    const dialog = await screen.findByRole("dialog", { name: "Snooze" })
    expect(dialog).toBeVisible()

    const options = within(dialog).getByRole("toolbar", {
      name: "Snooze options",
    })

    const [first, second] = within(options).getAllByRole("button")
    if (!first || !second) throw new Error("Expected two snooze options")
    await waitFor(() => expect(first).toHaveFocus())
    fireEvent.keyDown(first, { key: "ArrowDown" })
    await waitFor(() => expect(second).toHaveFocus())
    expect(first.tabIndex).toBe(-1)
    fireEvent.keyDown(second, { key: "ArrowUp" })
    await waitFor(() => expect(first).toHaveFocus())
    expect(screen.getByRole("textbox", { name: "Note" })).toBeVisible()
  })

  it("holds the next Needs attention chat when archiving the held one with Ctrl+E", async () => {
    renderSidebar()

    expect(attentionIds()).toEqual(["attn-1", "attn-2", "attn-3"])

    // Open the first attention chat; reading it must not drop it while held.
    fireEvent.click(screen.getByText("Attention 1"))
    expect(attentionIds()).toEqual(["attn-1", "attn-2", "attn-3"])

    // Archive it with Ctrl+E: only attn-1 should leave, and attn-2 should be
    // selected and held at the top even though opening it marks it read.
    await act(async () => {
      fireEvent.keyDown(document, { key: "e", code: "KeyE", ctrlKey: true })
    })

    expect(attentionIds()).toEqual(["attn-2", "attn-3"])
    expect(selectedRowId()).toBe("attn-2")

    // Archiving again keeps triage moving one chat at a time.
    await act(async () => {
      fireEvent.keyDown(document, { key: "e", code: "KeyE", ctrlKey: true })
    })

    // Archiving the last Needs attention chat moves to the filtered list below.
    await act(async () => {
      fireEvent.keyDown(document, { key: "e", code: "KeyE", ctrlKey: true })
    })

    expect(attentionIds()).toEqual([])
    expect(selectedRowId()).toBe("work-1")
  })

  it("holds the next Needs attention chat when snoozing the held one", async () => {
    const { store } = renderSidebar()

    fireEvent.click(screen.getByText("Attention 1"))
    expect(attentionIds()).toEqual(["attn-1", "attn-2", "attn-3"])

    await act(async () => {
      store
        .get(moveSessionAtom)
        ?.snooze("attn-1" as SessionId, new Date("2026-12-06T12:00:00.000Z"))
    })

    expect(attentionIds()).toEqual(["attn-2", "attn-3"])
    expect(selectedRowId()).toBe("attn-2")
  })

  it("releases the hold when selecting a chat outside Needs attention", async () => {
    renderSidebar()

    await act(async () => {
      fireEvent.click(screen.getByText("Attention 1"))
    })

    expect(attentionIds()).toEqual(["attn-1", "attn-2", "attn-3"])

    await act(async () => {
      fireEvent.click(screen.getByText("Work chat"))
    })

    expect(attentionIds()).toEqual(["attn-2", "attn-3"])
  })
})

describe("SessionSidebar collapsing the selected chat's section", () => {
  beforeEach(() => {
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
    vi.restoreAllMocks()
  })

  const pressModL = () =>
    act(async () => {
      fireEvent.keyDown(document, { key: "l", code: "KeyL", ctrlKey: true })
    })

  const idleHeading = () => screen.getByRole("button", { name: /^Idle/ })

  it("undoes a collapse by click with mod+l", async () => {
    renderSidebar()

    await act(async () => {
      fireEvent.click(screen.getByText("Work chat"))
    })

    await act(async () => {
      fireEvent.click(idleHeading())
    })

    expect(selectedRowId()).toBe(null)
    expect(screen.queryByText("Work chat")).toBeNull()

    await pressModL()

    expect(selectedRowId()).toBe("work-1")
  })

  it("toggles the section with mod+l", async () => {
    renderSidebar()

    await act(async () => {
      fireEvent.click(screen.getByText("Work chat"))
    })

    await pressModL()
    expect(selectedRowId()).toBe(null)
    expect(screen.queryByText("Work chat")).toBeNull()

    await pressModL()
    expect(selectedRowId()).toBe("work-1")
  })

  it("opens a chat ready to rename from its right-click menu", async () => {
    const { store } = renderSidebar()

    fireEvent.contextMenu(screen.getByText("Work chat"))
    const item = await screen.findByRole("menuitem", { name: "Rename" })
    await act(async () => {
      fireEvent.click(item)
    })

    expect(selectedRowId()).toBe("work-1")
    expect(store.get(renameAtom)).toBe("work-1")
  })
})
