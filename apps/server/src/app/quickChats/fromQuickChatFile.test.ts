import { describe, expect, it } from "vitest";
import { fromQuickChatFile } from "./fromQuickChatFile.ts";
import type { QuickChatFile } from "./QuickChatFile.ts";

describe("fromQuickChatFile", () => {
  it("counts an answer cut off by a restart as stopped", () => {
    const file = {
      version: 1,
      id: "6f1c9a52-6a7e-4b8e-9a43-2a4c8f0f1e11",
      title: "Hi",
      createdAt: "2026-12-07T00:00:00.000Z",
      updatedAt: "2026-12-07T00:00:00.000Z",
      model: { provider: "anthropic", model: "claude-opus-5-5" },
      messages: [
        {
          id: "a",
          role: "assistant",
          text: "Hel",
          createdAt: "2026-12-07T00:00:00.000Z",
          model: { provider: "anthropic", model: "claude-opus-5-5" },
          status: "streaming",
          error: null,
        },
      ],
    } as unknown as QuickChatFile;

    const chat = fromQuickChatFile(file);
    expect(chat.answering).toBe(false);
    expect(chat.messages[0]?.status).toBe("stopped");
    expect(chat.messages[0]?.text).toBe("Hel");
  });
});
