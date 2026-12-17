import type { SessionId } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DraftHeader } from "./DraftHeader"

vi.mock("../data/useSessionList", () => ({
  useSessionList: () => [{ id: "creator", title: "forum sync bug" }],
}))

const renderHeader = (
  onClear?: () => void,
  locked = false,
  onLabelSubmit = vi.fn(),
  origin: { createdBy: SessionId; draftRef: string } | null = null
) =>
  render(
    <TooltipProvider>
      <DraftHeader
        label="Fix bug"
        labelSuggested={false}
        labelMissing={false}
        onLabelChange={vi.fn()}
        onLabelSubmit={onLabelSubmit}
        notes=""
        pinned={false}
        onChange={vi.fn()}
        schedule={null}
        onScheduleChange={vi.fn()}
        quickChat={false}
        onQuickChatChange={vi.fn()}
        onClear={onClear}
        origin={origin}
        locked={locked}
      />
    </TooltipProvider>
  )

describe("DraftHeader", () => {
  it("shows a delete draft button once the form is a draft", () => {
    const onClear = vi.fn()
    renderHeader(onClear)

    fireEvent.click(screen.getByRole("button", { name: "Delete draft" }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it("hides the delete draft button until it is a draft", () => {
    renderHeader()

    expect(
      screen.queryByRole("button", { name: "Delete draft" })
    ).not.toBeInTheDocument()
  })

  it("keeps only the delete draft button enabled while locked", () => {
    const onClear = vi.fn()
    renderHeader(onClear, true)

    expect(screen.getByRole("button", { name: "Pin" })).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Delete draft" }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it("shows which chat's agent drafted it, and its ref", () => {
    renderHeader(undefined, false, vi.fn(), {
      createdBy: "creator" as SessionId,
      draftRef: "07db0fe8",
    })

    expect(screen.getByText("forum sync bug")).toBeInTheDocument()
    expect(screen.getByText("07db0fe8")).toBeInTheDocument()
  })

  it("submits when Enter is pressed in the label", () => {
    const onLabelSubmit = vi.fn()
    renderHeader(undefined, false, onLabelSubmit)

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Label" }), {
      key: "Enter",
    })

    expect(onLabelSubmit).toHaveBeenCalledTimes(1)
  })
})
