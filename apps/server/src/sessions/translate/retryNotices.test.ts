import type { TurnItem } from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vitest";
import { toEntry } from "./toEntry.ts";

const at = DateTime.makeUnsafe("2026-12-01T00:00:00.000Z");

const retryItem = (status: TurnItem["status"], attempt: number) =>
  ({
    id: "error-1",
    type: "error",
    status,
    startedAt: at,
    updatedAt: at,
    failure: { message: "Couldn't reach the Claude API." },
    retry: { attempt, maxAttempts: 10, retryDelayMs: 2000 },
  }) as unknown as TurnItem;

describe("provider retries in the transcript", () => {
  it("says the provider is retrying while it is", () => {
    expect(toEntry(retryItem("running", 3), () => "")).toMatchObject({
      type: "notice",
      tone: "info",
      text: "Couldn't reach the Claude API. Retrying (attempt 3 of 10)…",
    });
  });

  it("says it recovered once it does", () => {
    expect(toEntry(retryItem("completed", 1), () => "")).toMatchObject({
      tone: "info",
      text: "Recovered after 1 retry.",
    });
  });

  it("shows an error once the provider gives up", () => {
    expect(toEntry(retryItem("failed", 10), () => "")).toMatchObject({
      tone: "error",
      text: "Couldn't reach the Claude API.",
    });
  });
});
