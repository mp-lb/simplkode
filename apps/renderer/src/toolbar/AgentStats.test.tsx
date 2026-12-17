import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AgentStats } from "./AgentStats"

vi.mock("../sessions/data/useSessionsData", () => ({
  useSessionsData: () => ({
    sessions: [
      { id: "parent", status: "background", workingSubagents: 2 },
      { id: "other", status: "running" },
    ],
  }),
}))

it("shows the working total and its sub-agent breakdown alongside waiting", async () => {
  render(
    <TooltipProvider>
      <AgentStats />
    </TooltipProvider>
  )

  expect(screen.getByLabelText("Waiting: 1")).toBeTruthy()
  const working = screen.getByLabelText("Working: 3")
  fireEvent.mouseEnter(working)
  fireEvent.mouseMove(working)
  expect(
    await screen.findByText("3 agents working, including 2 sub-agents")
  ).toBeTruthy()
})
