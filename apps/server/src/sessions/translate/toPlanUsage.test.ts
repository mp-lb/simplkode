import { ProviderDriverKind } from "@mp-lb/simplkode-contracts";
import { describe, expect, it } from "vite-plus/test";
import { toPlanUsage } from "./toPlanUsage.ts";

const source = {
  driver: ProviderDriverKind.make("codex"),
  auth: { status: "authenticated", label: "Pro", email: "private@example.org" },
  models: ["opencode-go/a", "other/b", "claude-fable-5"].map((slug) => ({
    name: slug,
    slug,
    isCustom: false,
    capabilities: null,
  })),
} as const;
const limit = {
  id: "primary",
  kind: "session",
  label: "Session",
  usedPercent: 73,
  windowDurationMins: 300,
} as const;
const usage = {
  checkedAt: "2026-12-15T10:00:00Z",
  credentialFingerprint: "private",
  windows: [limit],
};

describe("toPlanUsage", () => {
  it("publishes only display data and separates credits from plan limits", () => {
    expect(toPlanUsage(source)).toBeUndefined();
    const result = toPlanUsage({
      ...source,
      usageLimits: {
        ...usage,
        windows: [limit, { ...limit, id: "individual" }],
      },
    });
    expect(result).toEqual({
      plan: "Pro",
      checkedAt: usage.checkedAt,
      windows: [
        {
          id: "primary",
          label: "5 hours",
          remaining: 27,
          resetsAt: null,
          models: null,
          extraSpend: false,
        },
        {
          id: "individual",
          label: "5 hours",
          remaining: 27,
          resetsAt: null,
          models: null,
          extraSpend: true,
        },
      ],
    });
  });

  it("limits Go and console budgets to their models", () => {
    const result = toPlanUsage({
      ...source,
      driver: ProviderDriverKind.make("opencode"),
      usageLimits: {
        ...usage,
        windows: [
          { ...limit, id: "go_weekly" },
          { ...limit, providerIds: ["other"] },
          { ...limit, modelIds: [] },
        ],
      },
    });
    expect(result?.windows.map((row) => row.models)).toEqual([
      ["opencode-go/a"],
      ["other/b"],
      [],
    ]);
  });

  it("matches Claude's named weekly allowance to its model family", () => {
    const result = toPlanUsage({
      ...source,
      driver: ProviderDriverKind.make("claudeAgent"),
      usageLimits: { ...usage, windows: [{ ...limit, id: "seven_day_fable" }] },
    });
    expect(result?.windows[0]?.models).toEqual(["claude-fable-5"]);
  });
});
