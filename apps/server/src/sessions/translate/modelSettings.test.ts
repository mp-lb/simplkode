import { ServerProvider } from "@mp-lb/simplkode-contracts";
import { ModelChoice, Provider } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { toModelChoice } from "./toModelChoice.ts";
import { toModelSelection } from "./toModelSelection.ts";
import { toProvider } from "./toProvider.ts";

const provider = Schema.decodeUnknownSync(ServerProvider)({
  instanceId: "codex",
  driver: "codex",
  enabled: true,
  installed: true,
  version: "1",
  status: "ready",
  auth: { status: "authenticated" },
  checkedAt: "2026-04-10T00:00:00.000Z",
  models: [
    {
      slug: "astra",
      name: "Astra",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "serviceTier",
            label: "Service Tier",
            type: "select",
            currentValue: "priority",
            options: [
              { id: "default", label: "Standard" },
              { id: "priority", label: "Fast" },
            ],
          },
          { id: "extra", label: "Extra", type: "boolean", currentValue: true },
          { id: "unsafe", label: "Mode", type: "boolean", role: "mode" },
        ],
      },
    },
  ],
});
const choice = Schema.decodeUnknownSync(ModelChoice)({
  provider: "codex",
  model: "astra",
});
const providers = Effect.succeed([provider]);
describe("model settings", () => {
  it("publishes inherited speed and excludes access modes", () => {
    const result = Schema.decodeUnknownSync(Provider)(toProvider(provider));
    expect(result.models[0]?.settings).toMatchObject([
      { label: "Speed", inherited: "priority", summary: "speed" },
      { id: "extra", inherited: true },
    ]);
  });
  it("round trips Standard and false without pinning inherited settings", async () => {
    const explicit = {
      ...choice,
      settings: { serviceTier: "default", extra: false },
    };
    for (const model of [choice, explicit]) {
      const selection = await Effect.runPromise(
        toModelSelection(providers, model),
      );
      expect(toModelChoice(selection)).toEqual(model);
    }
  });
  it("rejects unavailable values and modes from clients", async () => {
    for (const settings of [
      { serviceTier: "unknown" },
      { unsafe: true },
    ] as const)
      expect(
        await Effect.runPromise(
          Effect.isFailure(
            toModelSelection(providers, { ...choice, settings }),
          ),
        ),
      ).toBe(true);
  });
});
