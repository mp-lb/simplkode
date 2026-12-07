import { describe, expect, it } from "vitest";
import type { ProviderTurn } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";

import { toUsageTurn } from "./toUsageTurn.ts";

const completedAt = DateTime.makeUnsafe("2026-12-08T01:02:03.000Z");

const turn = (overrides: Partial<ProviderTurn>): ProviderTurn =>
  ({
    id: "turn-1",
    providerThreadId: "thread-1",
    status: "completed",
    completedAt,
    ...overrides,
  }) as ProviderTurn;

describe("toUsageTurn", () => {
  it("counts a finished turn's main agent tokens", () => {
    expect(
      toUsageTurn(
        turn({
          model: "claude-opus-5-5",
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: true,
            inputTokens: 1000,
            cachedInputTokens: 800,
            outputTokens: 50,
            otherUsage: { inputTokens: 200, outputTokens: 20 },
          },
        }),
        "claude",
      ),
    ).toEqual({
      providerTurnId: "turn-1",
      provider: "claude",
      model: "claude-opus-5-5",
      completedAt: "2026-12-08T01:02:03.000Z",
      inputTokens: 1000,
      cachedInputTokens: 800,
      outputTokens: 50,
    });
  });

  it("falls back to the usage's model, then unknown", () => {
    const usage = {
      usageScope: "main_agent",
      usageStatus: "partial",
      hasSubagents: false,
      outputTokens: 5,
    } as const;
    expect(
      toUsageTurn(turn({ turnTokenUsage: { ...usage, models: ["gpt-6"] } }), "opencode")
        ?.model,
    ).toBe("gpt-6");
    expect(toUsageTurn(turn({ turnTokenUsage: usage }), "opencode")?.model).toBe(
      "unknown",
    );
  });

  it("skips turns without usage to count", () => {
    const usage = {
      usageScope: "main_agent",
      usageStatus: "complete",
      hasSubagents: false,
      inputTokens: 10,
      outputTokens: 10,
    } as const;
    expect(toUsageTurn(turn({}), "claude")).toBeNull();
    expect(
      toUsageTurn(turn({ turnTokenUsage: usage, completedAt: null }), "claude"),
    ).toBeNull();
    expect(
      toUsageTurn(
        turn({ turnTokenUsage: { ...usage, localCommand: true } }),
        "claude",
      ),
    ).toBeNull();
    expect(
      toUsageTurn(
        turn({
          turnTokenUsage: { ...usage, usageStatus: "unavailable", inputTokens: 0, outputTokens: 0 },
        }),
        "claude",
      ),
    ).toBeNull();
  });
});
