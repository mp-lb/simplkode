import { describe, expect, it } from "vitest";
import type { KeyCheck } from "./KeyCheck.ts";
import { toSnapshot } from "./toSnapshot.ts";

const snapshot = (check: KeyCheck) =>
  toSnapshot({
    driverKind: "openai",
    instanceId: "openai",
    name: "OpenAI",
    enabled: true,
    checkedAt: "2026-01-01T00:00:00.000Z",
    check,
  });

describe("toSnapshot", () => {
  it("is ready with the key's models, the first as default", () => {
    const provider = snapshot({
      type: "ready",
      models: [
        { id: "gpt-5", name: "GPT-5" },
        { id: "gpt-4o", name: "GPT-4o" },
      ],
    });

    expect(provider).toMatchObject({
      status: "ready",
      installed: true,
      auth: { status: "authenticated" },
    });

    expect(
      provider.models.map((model) => [model.slug, model.isDefault === true]),
    ).toEqual([
      ["gpt-5", true],
      ["gpt-4o", false],
    ]);
  });

  it("asks for a key when none is saved", () => {
    expect(snapshot({ type: "no_key" })).toMatchObject({
      status: "warning",
      auth: { status: "unauthenticated" },
      message: "Add your OpenAI API key to use it.",
      models: [],
    });
  });

  it("is signed out only when the key was rejected", () => {
    expect(
      snapshot({ type: "failed", keyRejected: true, message: "Bad key." }),
    ).toMatchObject({
      status: "error",
      auth: { status: "unauthenticated" },
    });

    expect(
      snapshot({ type: "failed", keyRejected: false, message: "Offline." }).auth
        .status,
    ).not.toBe("unauthenticated");
  });
});
