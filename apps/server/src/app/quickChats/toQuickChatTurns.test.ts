import type { QuickChatMessage } from "@mp-lb/simplcode-app";
import { describe, expect, it } from "vitest";
import { toQuickChatTurns } from "./toQuickChatTurns.ts";

const message = (
  role: QuickChatMessage["role"],
  text: string,
  status: QuickChatMessage["status"] = "done",
): QuickChatMessage => ({
  id: text,
  role,
  text,
  createdAt: "2026-12-07T00:00:00.000Z",
  model: { provider: "openai", model: "gpt-5" },
  status,
  error: null,
});

describe("toQuickChatTurns", () => {
  it("leaves out failed and empty answers, keeping stopped ones with text", () => {
    expect(
      toQuickChatTurns([
        message("user", "q1"),
        message("assistant", "boom", "failed"),
        message("user", "q2"),
        message("assistant", "", "stopped"),
        message("user", "q3"),
        message("assistant", "partial", "stopped"),
      ]),
    ).toEqual([
      { role: "user", text: "q1" },
      { role: "user", text: "q2" },
      { role: "user", text: "q3" },
      { role: "assistant", text: "partial" },
    ]);
  });
});
