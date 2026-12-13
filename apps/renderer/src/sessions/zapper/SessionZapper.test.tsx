import type {
  AppSettings,
  Repo,
  ResolvedRepo,
  RepoId,
  SessionLabels,
  ZapperRepoOverview,
} from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { sessionsConnectionContext } from "../../server/sessionsConnectionContext"
import { sessionsDataContext } from "../data/sessionsDataContext"
import { SessionZapper } from "./SessionZapper"

const sessionId = "session-1" as SessionId

const repoA: ResolvedRepo = {
  id: "repo-a" as RepoId,
  slug: "frontend" as Repo["slug"],
  type: "github",
  localPath: "/work/frontend",
  remote: null,
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-01-01T00:00:00.000Z" as Repo["createdAt"],
  updatedAt: "2026-01-01T00:00:00.000Z" as Repo["updatedAt"],
  overrides: [],
  config: { _tag: "missing" },
}

const repoB: ResolvedRepo = {
  id: "repo-b" as RepoId,
  slug: "backend" as Repo["slug"],
  type: "github",
  localPath: "/work/backend",
  remote: null,
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-01-01T00:00:00.000Z" as Repo["createdAt"],
  updatedAt: "2026-01-01T00:00:00.000Z" as Repo["updatedAt"],
  overrides: [],
  config: { _tag: "missing" },
}

const labelsMap = new Map<SessionId, SessionLabels>([
  [
    sessionId,
    {
      id: sessionId,
      snoozedUntil: null,
      archived: false,
      archivedAt: null,
      pinnedAt: null,
      pinPosition: null,
      tags: [],
      repos: [
        { id: repoA.id, worktree: null },
        { id: repoB.id, worktree: "/worktrees/backend/feat" },
      ],
      readAt: null,
      notes: "",
      snoozeNote: "",
    },
  ],
])

const overviewsFixture: ReadonlyArray<ZapperRepoOverview> = [
  {
    repoId: repoA.id,
    slug: "frontend",
    worktree: false,
    services: [{ service: "web", status: "up", type: "native" }],
    links: [{ name: "App", url: "http://localhost:3000", isHomepage: true }],
    tasks: [{ name: "lint", desc: "Run linter" }],
    error: null,
  },
  {
    repoId: repoB.id,
    slug: "backend",
    worktree: true,
    services: [{ service: "api", status: "down", type: "native" }],
    links: [],
    tasks: [],
    error: null,
  },
]

const renderZapper = (options: {
  enabled: boolean
  overviews?: ReadonlyArray<ZapperRepoOverview>
}) => {
  const zapperOverview = vi.fn(() =>
    Effect.succeed(options.overviews ?? overviewsFixture)
  )

  const zapperCommand = vi.fn(() => Effect.void)
  const zapperOpenLink = vi.fn(() => Effect.void)

  const settings: AppSettings = {
    reposFolder: "~/Work",
    worktreesFolder: "~/Documents/simplkode/worktrees",
    organizerInstructions: "",
    integrations: { git: true, zapper: options.enabled },
  }

  const connection = {
    app: {
      settings: () => Stream.succeed(settings),
      repos: () => Stream.succeed([repoA, repoB]),
      zapperOverview,
      zapperCommand,
      zapperOpenLink,
    },
  } as never

  render(
    <TooltipProvider>
      <sessionsConnectionContext.Provider value={connection}>
        <sessionsDataContext.Provider
          value={{
            sessions: [],
            labels: labelsMap,
            repos: [repoA, repoB],
            locks: [],
          }}
        >
          <SessionZapper id={sessionId} />
        </sessionsDataContext.Provider>
      </sessionsConnectionContext.Provider>
    </TooltipProvider>
  )

  return { zapperOverview, zapperCommand, zapperOpenLink }
}

describe("SessionZapper", () => {
  it("renders nothing and does not query Zapper when disabled", () => {
    const { zapperOverview } = renderZapper({ enabled: false })
    expect(
      screen.queryByRole("button", { name: "Zapper" })
    ).not.toBeInTheDocument()

    expect(zapperOverview).not.toHaveBeenCalled()
  })

  it("renders a dropdown with separate repo tiles and opens the modal", async () => {
    const { zapperCommand } = renderZapper({ enabled: true })

    const trigger = await screen.findByRole("button", { name: "Zapper" })
    fireEvent.click(trigger)

    expect(await screen.findByText("frontend")).toBeInTheDocument()
    expect(screen.getByText("backend")).toBeInTheDocument()
    expect(screen.getByText("1 native")).toBeInTheDocument()
    expect(screen.getByText("Not running")).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", { name: "Start backend Zapper services" })
    )

    await waitFor(() =>
      expect(zapperCommand).toHaveBeenCalledWith({
        sessionId,
        repoId: repoB.id,
        action: "up",
        target: undefined,
        params: undefined,
      })
    )

    const moreButtons = screen.getAllByRole("button", { name: "More" })
    fireEvent.click(moreButtons[0]!)

    expect(
      await screen.findByRole("heading", { name: "Zapper · frontend" })
    ).toBeInTheDocument()

    expect(screen.getByText("web")).toBeInTheDocument()
    expect(screen.getByText("Running")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Restart" }))
    await waitFor(() =>
      expect(zapperCommand).toHaveBeenCalledWith({
        sessionId,
        repoId: repoA.id,
        action: "restart",
        target: "web",
        params: undefined,
      })
    )
  })

  it("puts the bar straight in the header when only one repo has Zapper", async () => {
    const { zapperCommand } = renderZapper({
      enabled: true,
      overviews: [overviewsFixture[1]!],
    })

    const start = await screen.findByRole("button", {
      name: "Start backend Zapper services",
    })

    // The button is for phones only, where there's no room for the bar.
    expect(
      screen.getByRole("button", { name: "Zapper" }).closest(".sm\\:hidden")
    ).not.toBeNull()

    expect(screen.getByText("Not running")).toBeInTheDocument()

    fireEvent.click(start)
    await waitFor(() =>
      expect(zapperCommand).toHaveBeenCalledWith({
        sessionId,
        repoId: repoB.id,
        action: "up",
        target: undefined,
        params: undefined,
      })
    )

    fireEvent.click(screen.getByRole("button", { name: "More" }))
    expect(
      await screen.findByRole("heading", { name: "Zapper · backend" })
    ).toBeInTheDocument()
  })
})
