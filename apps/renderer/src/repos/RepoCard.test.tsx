import type { Repo } from "@mp-lb/simplkode-app"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesktopBridge } from "../DesktopBridge"
import { RepoCard } from "./RepoCard"

const repo = {
  id: "r1",
  slug: "app",
  localPath: "/home/me/Work/app",
  remote: "acme/app",
  type: "github",
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
} as unknown as Repo

const renderCard = (onEdit = vi.fn(), onPin = vi.fn()) =>
  render(
    <RepoCard
      repo={repo}
      onEdit={onEdit}
      onNewWorktree={vi.fn()}
      onShowWorktrees={vi.fn()}
      onPin={onPin}
      onWriteConfig={vi.fn()}
      onDelete={vi.fn()}
    />
  )

afterEach(() => {
  delete window.simplkode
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
    window.simplkode = { folders: { open } } as unknown as DesktopBridge
    const onEdit = vi.fn()
    renderCard(onEdit)

    fireEvent.click(screen.getByRole("button", { name: "/home/me/Work/app" }))

    expect(open).toHaveBeenCalledWith("/home/me/Work/app")
    expect(onEdit).not.toHaveBeenCalled()
  })

  it("pins the repo from its right-click menu", async () => {
    const onPin = vi.fn()
    renderCard(vi.fn(), onPin)

    fireEvent.contextMenu(screen.getByRole("button", { name: "app" }))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Pin" }))

    expect(onPin).toHaveBeenCalledWith(true)
  })
})
