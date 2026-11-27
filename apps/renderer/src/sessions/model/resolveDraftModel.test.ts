import { ProviderId } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import type { ModelOption } from "./ModelOption"
import { modelChoiceKey } from "./modelChoiceKey"
import { resolveDraftModel } from "./resolveDraftModel"

const provider = ProviderId.make("claude")

const option = (model: string, isDefault = false): ModelOption => {
  const choice = { provider, model }

  return {
    key: modelChoiceKey(choice),
    choice,
    providerId: provider,
    title: model,
    description: model,
    isDefault,
  }
}

const options = [option("opus"), option("sonnet", true), option("haiku")]

describe("resolveDraftModel", () => {
  it("keeps the last picked model while it's offered", () => {
    expect(
      resolveDraftModel(options, { provider, model: "haiku" })?.model
    ).toBe("haiku")
  })

  it("falls back to the provider's default model", () => {
    expect(resolveDraftModel(options, { provider, model: "gone" })?.model).toBe(
      "sonnet"
    )

    expect(resolveDraftModel(options, null)?.model).toBe("sonnet")
  })

  it("is null when nothing is offered", () => {
    expect(resolveDraftModel([], null)).toBeNull()
  })
})
