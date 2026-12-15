import { ProviderId, type Provider } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { PlanUsageButton } from "./PlanUsageButton"

const limit = {
  id: "primary",
  label: "5 hours",
  remaining: 75,
  resetsAt: "2099-04-05T12:00:00Z",
  models: null,
  extraSpend: false,
}

const provider: Provider = {
  id: ProviderId.make("codex"),
  name: "Codex",
  kind: "agent",
  status: "ready",
  message: null,
  access: ["full"],
  skills: [],
  slashCommands: [],
  models: [],
  planUsage: {
    plan: "Pro",
    checkedAt: "2026-04-01T12:00:00Z",
    windows: [
      limit,
      {
        ...limit,
        id: "secondary",
        label: "Weekly",
        remaining: 20,
        models: ["a"],
      },
      {
        ...limit,
        id: "credits",
        label: "Monthly credit limit",
        remaining: 0,
        extraSpend: true,
      },
      {
        ...limit,
        id: "expired",
        label: "Expired",
        remaining: 0,
        resetsAt: "2020-01-01T00:00:00Z",
      },
    ],
  },
}

describe("PlanUsageButton", () => {
  it("shows only the ring until clicked and follows the selected model", async () => {
    const { rerender } = render(
      <PlanUsageButton provider={provider} model="a" />
    )

    expect(screen.queryByText("Weekly")).toBeNull()
    fireEvent.click(
      screen.getByRole("button", { name: "Plan usage, 20% remaining" })
    )

    expect(await screen.findByText("Weekly")).toBeVisible()
    expect(screen.getByText("75% left")).toBeVisible()
    expect(screen.getByText("0% left")).toBeVisible()
    expect(screen.getAllByText(/^Resets /)).toHaveLength(3)
    expect(screen.queryByText("Expired")).toBeNull()
    rerender(<PlanUsageButton provider={provider} model="b" />)
    expect(
      screen.getByRole("button", { name: "Plan usage, 75% remaining" })
    ).toBeVisible()

    expect(screen.queryByText("Weekly")).toBeNull()
    rerender(<PlanUsageButton provider={undefined} model="b" />)
    expect(screen.queryByRole("button")).toBeNull()
  })
})
