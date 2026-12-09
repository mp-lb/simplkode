import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { KickoffInput } from "./KickoffInput"
import type { SetupJob } from "./SetupJob"
import { SetupJobCard } from "./SetupJobCard"

const job = (phase: SetupJob["phase"]): SetupJob => ({
  input: {} as KickoffInput,
  startedAt: 0,
  phase,
  steps: [],
  error: null,
  session: null,
})

const renderCard = (phase: SetupJob["phase"]) => {
  const handlers = {
    onCancel: vi.fn(),
    onDelete: vi.fn(),
    onEdit: vi.fn(),
    onRetry: vi.fn(),
  }

  render(<SetupJobCard job={job(phase)} {...handlers} />)
  return handlers
}

describe("SetupJobCard", () => {
  it("offers to delete the draft once the launch fails", () => {
    const { onDelete } = renderCard("failed")

    fireEvent.click(screen.getByRole("button", { name: "Delete draft" }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Try again" })
    ).toBeInTheDocument()
  })

  it("only offers to cancel while it runs", () => {
    renderCard("running")

    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Delete draft" })
    ).not.toBeInTheDocument()
  })
})
