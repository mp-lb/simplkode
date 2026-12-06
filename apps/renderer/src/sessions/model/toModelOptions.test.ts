import { ProviderId, type Provider } from "@mp-lb/simplcode-sessions"
import { describe, expect, it } from "vitest"
import { toModelOptions } from "./toModelOptions"

const provider = (id: string, status: Provider["status"]): Provider => ({
  id: ProviderId.make(id),
  name: id,
  kind: "agent",
  status,
  message: null,
  models: [{ id: `${id}-model`, name: `${id} model`, isDefault: true }],
  access: ["full"],
  skills: [],
  slashCommands: [],
})

describe("toModelOptions", () => {
  it("offers the models of ready providers only", () => {
    const options = toModelOptions([
      provider("claude", "ready"),
      provider("opencode", "unavailable"),
    ])

    expect(options.map((option) => option.key)).toEqual(["claude:claude-model"])
    expect(options[0]).toMatchObject({
      choice: { provider: "claude", model: "claude-model" },
      description: "claude · claude-model",
      isDefault: true,
    })
  })
})
