import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { WorktreesCheckbox } from "./WorktreesCheckbox"

describe("WorktreesCheckbox", () => {
  it("toggles worktrees when clicked", () => {
    const onChange = vi.fn()
    render(
      <WorktreesCheckbox
        checked={false}
        suggested={false}
        onChange={onChange}
      />
    )

    const checkbox = screen.getByRole("checkbox", { name: "Enable worktrees" })
    expect(checkbox).not.toBeChecked()

    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it("toggles when clicking its label text", () => {
    const onChange = vi.fn()
    render(
      <WorktreesCheckbox checked={true} suggested={false} onChange={onChange} />
    )

    const checkbox = screen.getByRole("checkbox", { name: "Enable worktrees" })
    expect(checkbox).toBeChecked()

    fireEvent.click(screen.getByText("Enable worktrees"))
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it("uses dashed styling while checked as an organizer suggestion", () => {
    render(
      <WorktreesCheckbox checked={true} suggested={true} onChange={vi.fn()} />
    )

    expect(
      screen.getByRole("checkbox", { name: "Enable worktrees" })
    ).toHaveClass("data-checked:border-dashed")
  })
})
