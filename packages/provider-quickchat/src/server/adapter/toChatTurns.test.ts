import { describe, expect, it } from "vitest";
import { toChatTurns } from "./toChatTurns.ts";

describe("toChatTurns", () => {
  it("sends the conversation, then the new message", () => {
    expect(
      toChatTurns(
        [
          { role: "user", text: "Hi" },
          { role: "assistant", text: "Hello!" },
        ],
        "How are you?",
      ),
    ).toEqual([
      { role: "user", text: "Hi" },
      { role: "assistant", text: "Hello!" },
      { role: "user", text: "How are you?" },
    ]);
  });

  it("joins back-to-back messages from the same side", () => {
    expect(toChatTurns([{ role: "user", text: "First" }], "Second")).toEqual([
      { role: "user", text: "First\n\nSecond" },
    ]);
  });
});
