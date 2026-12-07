import type { GitRepoResult, GitRepoStatus, RepoId } from "@mp-lb/simplkode-app"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { describe, expect, it, vi } from "vitest"
import { sessionsConnectionContext } from "../server/sessionsConnectionContext"
import { GitPanel } from "./GitPanel"

const status = (
  repoId: string,
  slug: string,
  overrides: Partial<GitRepoStatus> = {}
): GitRepoStatus => ({
  repoId: repoId as RepoId,
  slug,
  worktree: false,
  folder: `/work/${slug}`,
  branch: "main",
  upstream: "origin/main",
  ahead: 0,
  behind: 0,
  changes: [],
  recentCommits: [],
  error: null,
  ...overrides,
})

const result = (repoId: string, slug: string, s: GitRepoResult["status"]) =>
  ({
    repoId,
    slug,
    worktree: false,
    status: s,
    branch: "main",
    message: s,
  }) as GitRepoResult

const setup = (first: ReadonlyArray<GitRepoStatus>, after = first) => {
  let reads = 0
  const gitStatus = vi.fn(() => Effect.succeed(reads++ === 0 ? first : after))

  const gitCommit = vi.fn(() =>
    Effect.succeed([result("a", "api", "committed")])
  )

  const gitSync = vi.fn(() => Stream.make(result("b", "web", "synced")))
  const connection = { app: { gitStatus, gitCommit, gitSync } } as never

  render(
    <sessionsConnectionContext.Provider value={connection}>
      <GitPanel scope={{ _tag: "all" }} />
    </sessionsConnectionContext.Provider>
  )

  return { gitStatus, gitCommit, gitSync }
}

const list = () => screen.getByRole("listbox", { name: "Repos" })

describe("GitPanel", () => {
  it("lists the repos with sync all held back until every repo is clean", async () => {
    setup([
      status("a", "api", { changes: [{ code: " M", path: "x.ts" }] }),
      status("b", "web"),
    ])

    expect(await screen.findByText("api")).toBeTruthy()
    expect(screen.getByText("Commit changes first")).toBeTruthy()
    expect(screen.queryByText("Commit all")).toBeNull()
  })

  it("commits a repo by keyboard, then reads the status again", async () => {
    const { gitCommit, gitStatus } = setup(
      [
        status("a", "api", { changes: [{ code: " M", path: "x.ts" }] }),
        status("b", "web"),
      ],
      [status("a", "api"), status("b", "web")]
    )

    await screen.findByText("api")

    fireEvent.keyDown(list(), { key: "ArrowDown" })
    fireEvent.keyDown(list(), { key: "Enter" })
    const input = await screen.findByPlaceholderText(/Commit message/)
    fireEvent.change(input, { target: { value: "Fix x" } })
    fireEvent.keyDown(input, { key: "Enter" })

    await waitFor(() =>
      expect(gitCommit).toHaveBeenCalledWith({
        target: { _tag: "all", repoIds: ["a"] },
        message: "Fix x",
      })
    )

    await waitFor(() => expect(gitStatus).toHaveBeenCalledTimes(2))
    expect(await screen.findByText("committed")).toBeTruthy()
  })

  it("syncs a clean repo on Enter", async () => {
    const { gitSync } = setup([status("a", "api"), status("b", "web")])
    await screen.findByText("web")

    // Sync all, api, then web.
    fireEvent.keyDown(list(), { key: "ArrowDown" })
    fireEvent.keyDown(list(), { key: "ArrowDown" })
    fireEvent.keyDown(list(), { key: "Enter" })

    await waitFor(() =>
      expect(gitSync).toHaveBeenCalledWith({
        target: { _tag: "all", repoIds: ["b"] },
        publish: false,
      })
    )
  })

  it("goes back to the list on Escape from the commit message", async () => {
    setup([status("a", "api", { changes: [{ code: " M", path: "x.ts" }] })])
    await screen.findByText("api")

    fireEvent.keyDown(list(), { key: "Enter" })
    const input = await screen.findByPlaceholderText(/Commit message/)
    fireEvent.keyDown(input, { key: "Escape" })

    await waitFor(() =>
      expect(screen.queryByPlaceholderText(/Commit message/)).toBeNull()
    )

    expect(document.activeElement).toBe(list())
  })
})
