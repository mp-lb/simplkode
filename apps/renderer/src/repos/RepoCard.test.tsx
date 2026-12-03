import type { Repo } from "@mp-lb/simplcode-app"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesktopBridge } from "../DesktopBridge"
import { RepoCard } from "./RepoCard"

const repo = {
  id: "r1",
  slug: "app",
  localPath: "/home/me/Work/app",
  remoteUrl: "https://github.com/acme/app",
  type: "github",
  tags: [],
  setupCommand: "",
} as unknown as Repo

const renderCard = (onEdit = vi.fn()) =>
  render(
    <RepoCard
      repo={repo}
      onEdit={onEdit}
      onNewWorktree={vi.fn()}
      onShowWorktrees={vi.fn()}
    />
  )

afterEach(() => {
  delete window.simplcode
})

describe("RepoCard", () => {
  it("links to the repo's remote", () => {
    renderCard()

    expect(
      screen.getByRole("link", { name: "github.com/acme/app" })
    ).toHaveAttribute("href", "https://github.com/acme/app")
  })

  it("opens the repo's folder without opening its editor", () => {
    const open = vi.fn(async () => true)
    window.simplcode = { folders: { open } } as unknown as DesktopBridge
    const onEdit = vi.fn()
    renderCard(onEdit)

    fireEvent.click(screen.getByRole("button", { name: "/home/me/Work/app" }))

    expect(open).toHaveBeenCalledWith("/home/me/Work/app")
    expect(onEdit).not.toHaveBeenCalled()
  })
})
