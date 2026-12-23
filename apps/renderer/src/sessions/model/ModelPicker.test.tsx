import { ProviderId } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ModelPicker } from "./ModelPicker"
import type { ModelOption } from "./ModelOption"
import { sameConfiguration, resolveConfiguration } from "./modelConfiguration"

const provider = ProviderId.make("codex")
const choice = { provider, model: "astra" }

const option: ModelOption = {
  key: "codex:astra",
  choice,
  providerId: provider,
  title: "Astra",
  description: "Codex",
  isDefault: true,
  settings: [
    {
      id: "reasoningEffort",
      label: "Reasoning",
      summary: "reasoning",
      inherited: "medium",
      choices: [
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
      ],
    },
    {
      id: "serviceTier",
      label: "Speed",
      summary: "speed",
      inherited: "priority",
      choices: [
        { value: "default", label: "Standard" },
        { value: "priority", label: "Fast", description: "Increased usage" },
      ],
    },
  ],
}

describe("Model picker", () => {
  it("applies reasoning and speed together on close", async () => {
    const change = vi.fn()
    render(
      <ModelPicker
        options={[option]}
        value={choice}
        defaultModel={choice}
        onChange={change}
      />
    )

    const trigger = screen.getByRole("button", {
      name: /Model: Astra.*Medium.*Fast.*Increased usage/,
    })

    expect(trigger.textContent).toBe("Medium")
    expect(trigger.title).not.toMatch(/inherit/i)
    fireEvent.click(trigger)
    expect(await screen.findByText("Manage providers")).toBeTruthy()
    fireEvent.click(await screen.findByRole("combobox", { name: "Reasoning" }))
    expect(screen.queryByText(/inherit/i)).toBeNull()
    fireEvent.pointerDown(await screen.findByRole("option", { name: "High" }))
    fireEvent.click(await screen.findByRole("option", { name: "High" }))
    fireEvent.click(screen.getByRole("combobox", { name: "Speed" }))
    fireEvent.pointerDown(
      await screen.findByRole("option", { name: "Standard" })
    )

    fireEvent.click(await screen.findByRole("option", { name: "Standard" }))
    expect(change).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Done" }))
    expect(change).toHaveBeenCalledExactlyOnceWith({
      ...choice,
      settings: { reasoningEffort: "high", serviceTier: "default" },
    })
  })

  it("keeps the other settings when changing only reasoning", async () => {
    const change = vi.fn()
    render(
      <ModelPicker
        options={[option]}
        value={choice}
        defaultModel={choice}
        onChange={change}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: /Model: Astra/ }))
    fireEvent.click(await screen.findByRole("combobox", { name: "Reasoning" }))
    const high = await screen.findByRole("option", { name: "High" })
    fireEvent.pointerDown(high)
    fireEvent.click(high)
    fireEvent.click(screen.getByRole("button", { name: "Done" }))
    expect(change).toHaveBeenCalledExactlyOnceWith({
      ...choice,
      settings: { reasoningEffort: "high", serviceTier: "priority" },
    })
  })

  it("restores the whole default in one click", async () => {
    const change = vi.fn()
    render(
      <ModelPicker
        options={[option]}
        value={{
          ...choice,
          settings: { reasoningEffort: "high", serviceTier: "default" },
        }}
        defaultModel={choice}
        onChange={change}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: /Model: Astra/ }))
    fireEvent.click(await screen.findByText("Use default"))
    expect(screen.queryByText("Use default")).toBeNull()
    fireEvent.click(screen.getByText("Done"))
    expect(change).toHaveBeenCalledExactlyOnceWith({
      ...choice,
      settings: { reasoningEffort: "medium", serviceTier: "priority" },
    })
  })

  it("offers setup when no models are ready", async () => {
    render(
      <ModelPicker
        options={[]}
        value={null}
        defaultModel={null}
        onChange={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: /No model/ }))
    expect(await screen.findByText("Set up agents")).toBeTruthy()
  })

  it("compares the displayed settings even for partial saved models", () => {
    const saved = { ...choice, settings: { serviceTier: "priority" } }
    expect(
      sameConfiguration(
        resolveConfiguration(saved, [option]),
        resolveConfiguration(choice, [option])
      )
    ).toBe(true)

    expect(
      sameConfiguration(
        { ...choice, settings: { a: false, b: "x" } },
        { ...choice, settings: { b: "x", a: false } }
      )
    ).toBe(true)
  })
})
