import { describe, expect, it } from "vitest";
import { isOpenAiChatModel } from "./isOpenAiChatModel.ts";

describe("isOpenAiChatModel", () => {
  it("keeps chat models and drops the rest", () => {
    expect(["gpt-5", "o3", "chatgpt-4o-latest"].every(isOpenAiChatModel)).toBe(
      true,
    );

    expect(
      [
        "gpt-4o-audio-preview",
        "text-embedding-3-small",
        "dall-e-3",
        "whisper-1",
        "gpt-image-1",
      ].some(isOpenAiChatModel),
    ).toBe(false);
  });
});
