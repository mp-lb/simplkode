import {
  ProviderDriverKind,
  ProviderInstanceId,
} from "@mp-lb/simplcode-contracts"
import { describe, expect, it } from "vitest"
import type { ModelOption } from "./ModelOption"
import { modelOptionKey } from "./modelOptionKey"
import { resolveDraftModelSelection } from "./resolveDraftModelSelection"

const instanceId = ProviderInstanceId.make("claudeAgent")

const option = (model: string, isDefault = false): ModelOption => {
  const selection = { instanceId, model }

  return {
    key: modelOptionKey(selection),
    selection,
    driverKind: ProviderDriverKind.make("claudeAgent"),
    title: model,
    description: model,
    isDefault,
  }
}

const options = [option("opus"), option("sonnet", true), option("haiku")]

describe("resolveDraftModelSelection", () => {
  it("keeps the last picked model while it's offered", () => {
    expect(
      resolveDraftModelSelection(options, { instanceId, model: "haiku" })?.model
    ).toBe("haiku")
  })

  it("falls back to the agent's default model", () => {
    expect(
      resolveDraftModelSelection(options, { instanceId, model: "gone" })?.model
    ).toBe("sonnet")
    expect(resolveDraftModelSelection(options, null)?.model).toBe("sonnet")
  })

  it("is null when nothing is offered", () => {
    expect(resolveDraftModelSelection([], null)).toBeNull()
  })
})
