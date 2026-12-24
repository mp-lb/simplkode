import { QueuedPromptId } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { QueuedPrompts } from "./QueuedPrompts"

it("keeps automatic details read-only and counts only user prompts", () => {
  const update = {
    id: QueuedPromptId.make("system"),
    text: "Background command completed (exit 0): head -2",
    systemSummary: "Background command finished",
    attachmentNames: [],
    at: "2026-12-24T10:00:00Z",
  }

  const prompt = {
    at: update.at,
    attachmentNames: [],
    id: QueuedPromptId.make("user"),
    text: "Continue",
  }

  const actions = { onEdit: vi.fn(), onSendNow: vi.fn(), onRemove: vi.fn() }
  const { rerender } = render(<QueuedPrompts {...actions} queue={[update]} />)
  expect(screen.queryByRole("button")).toBeNull()
  expect(screen.queryByText(/queued/)).toBeNull()
  const details = screen.getByText(update.text).closest("details")
  expect(details?.open).toBe(false)
  fireEvent.click(screen.getByText(update.systemSummary))
  expect(details?.open).toBe(true)

  rerender(<QueuedPrompts {...actions} queue={[update, prompt]} />)
  expect(screen.getByText("1 queued")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Edit in the composer" }))
  expect(actions.onEdit).toHaveBeenCalledWith(prompt)
  rerender(<QueuedPrompts {...actions} queue={[prompt]} />)
  expect(screen.queryByText(update.systemSummary)).toBeNull()
})
