import type { Entry } from "@mp-lb/simplcode-sessions";
import { describe, expect, it } from "vitest";
import { conversationText } from "./conversationText.ts";

const user = (text: string): Entry => ({
  type: "user",
  id: text,
  at: "2026-12-02T00:00:00.000Z",
  text,
  attachments: [],
});
const agent = (text: string): Entry => ({
  type: "assistant",
  id: text,
  at: "2026-12-02T00:00:00.000Z",
  text,
  streaming: false,
});

describe("conversationText", () => {
  it("lists prompts and replies", () => {
    expect(conversationText([user("fix the login"), agent("On it.")])).toBe(
      "User: fix the login\n\nAgent: On it.",
    );
  });

  it("keeps the first prompt and the latest messages that fit", () => {
    const long = "x".repeat(1900);
    const entries = [
      user("first"),
      ...Array.from({ length: 10 }, (_, i) => agent(`${i}${long}`)),
    ];
    const text = conversationText(entries);
    expect(text.startsWith("User: first\n\n[Earlier messages left out]")).toBe(
      true,
    );
    expect(text.endsWith(`Agent: 9${long}`)).toBe(true);
    expect(text.length).toBeLessThan(9000);
  });
});
