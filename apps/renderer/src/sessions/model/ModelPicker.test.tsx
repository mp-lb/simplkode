import { ProviderId } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ModelPicker } from "./ModelPicker"
import type { ModelOption } from "./ModelOption"
import {
  sameConfiguration,
  summarizeSettings,
  withSetting,
} from "./modelConfiguration"
import { resolveDraftModel } from "./resolveDraftModel"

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

    fireEvent.click(
      screen.getByRole("button", {
        name: /Model: Astra.*Medium.*Fast.*Increased usage/,
      })
    )

    fireEvent.click(await screen.findByRole("combobox", { name: "Reasoning" }))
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

  it("preserves explicit defaults and distinguishes inheritance from an equal current value", () => {
    const saved = withSetting(choice, "serviceTier", "priority")
    expect(resolveDraftModel([option], saved)).toEqual(saved)
    expect(sameConfiguration(saved, choice)).toBe(false)
    expect(withSetting(saved, "serviceTier", undefined)).toEqual(choice)
    expect(
      summarizeSettings(
        withSetting(saved, "serviceTier", "default"),
        option.settings
      ).speed
    ).toBeUndefined()

    expect(
      sameConfiguration(
        { ...choice, settings: { a: false, b: "x" } },
        { ...choice, settings: { b: "x", a: false } }
      )
    ).toBe(true)
  })
})
