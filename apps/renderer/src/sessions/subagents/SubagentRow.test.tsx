import { SessionId, type ToolEntry } from "@mp-lb/simplcode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { SubagentRow } from "./SubagentRow"

const child = SessionId.make("child")

const entry = (overrides: Partial<ToolEntry>): ToolEntry => ({
  id: "entry",
  at: "2026-11-29T00:00:00.000Z",
  type: "tool",
  kind: "agent",
  title: "Compute 17 × 23",
  detail: null,
  status: "running",
  childSessionId: child,
  ...overrides,
})

describe("SubagentRow", () => {
  it("shows its task and status until it has a result", () => {
    render(
      <SubagentRow
        entry={entry({})}
        sessionId={child}
        open={false}
        onOpen={() => {}}
      />
    )

    const row = screen.getByRole("button", {
      name: "Open subagent: Compute 17 × 23",
    })

    expect(row).toHaveTextContent("Running")
  })

  it("summarises its result once done", () => {
    render(
      <SubagentRow
        entry={entry({ status: "done", detail: "391\n\nThat's it." })}
        sessionId={child}
        open={false}
        onOpen={() => {}}
      />
    )

    const row = screen.getByRole("button")
    expect(row).toHaveTextContent("391")
    expect(row).not.toHaveTextContent("Completed")
  })

  it("opens its session when clicked", () => {
    const onOpen = vi.fn()
    render(
      <SubagentRow entry={entry({})} sessionId={child} open onOpen={onOpen} />
    )

    const row = screen.getByRole("button")
    expect(row).toHaveAttribute("aria-pressed", "true")
    fireEvent.click(row)
    expect(onOpen).toHaveBeenCalledWith(child)
  })
})
