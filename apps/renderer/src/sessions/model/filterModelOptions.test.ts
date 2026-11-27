import {
  ProviderDriverKind,
  ProviderInstanceId,
} from "@mp-lb/simplcode-contracts"
import { describe, expect, it } from "vitest"
import type { ModelOption } from "./ModelOption"
import { filterModelOptions } from "./filterModelOptions"

const option = (model: string, title: string): ModelOption => ({
  key: model,
  selection: { instanceId: ProviderInstanceId.make("claudeAgent"), model },
  driverKind: ProviderDriverKind.make("claudeAgent"),
  title,
  description: `Claude · ${model}`,
  isDefault: false,
})

const options = [
  option("claude-opus-5-5", "Claude Opus 5.5"),
  option("claude-haiku-4-5", "Claude Haiku 4.5"),
]

describe("filterModelOptions", () => {
  it("keeps every option for a blank query", () => {
    expect(filterModelOptions(options, "  ")).toEqual(options)
  })

  it("matches titles and descriptions case-insensitively", () => {
    expect(filterModelOptions(options, "HAIKU").map((o) => o.key)).toEqual([
      "claude-haiku-4-5",
    ])
    expect(filterModelOptions(options, "opus-5").map((o) => o.key)).toEqual([
      "claude-opus-5-5",
    ])
  })
})
