import { ProviderId } from "@mp-lb/simplkode-sessions";
import { describe, expect, it } from "vitest";
import { isQuickChatModel } from "./isQuickChatModel.ts";

const providers = [
  { id: ProviderId.make("claude"), kind: "agent" as const },
  { id: ProviderId.make("openai"), kind: "quick_chat" as const },
];

describe("isQuickChatModel", () => {
  it("is true only for a model on a quick chat provider", () => {
    expect(
      isQuickChatModel(
        { provider: ProviderId.make("openai"), model: "gpt-5" },
        providers,
      ),
    ).toBe(true);
    expect(
      isQuickChatModel(
        { provider: ProviderId.make("claude"), model: "opus" },
        providers,
      ),
    ).toBe(false);
    expect(isQuickChatModel(null, providers)).toBe(false);
  });
});
