import { describe, expect, it } from "vitest";
import { claudeTranscriptMessages } from "./claudeTranscriptMessages.ts";
import { retargetClaudeTranscript } from "./retargetClaudeTranscript.ts";

const line = (entry: object) => JSON.stringify(entry);
const at = "2026-11-01T10:00:00.000Z";

const transcript = [
  line({ type: "summary", summary: "x" }),
  line({ type: "user", sessionId: "old", timestamp: at, message: { content: "Fix the build" } }),
  line({
    type: "user",
    sessionId: "old",
    timestamp: at,
    isMeta: true,
    message: { content: "meta" },
  }),
  line({
    type: "assistant",
    sessionId: "old",
    timestamp: at,
    message: {
      content: [
        { type: "thinking", thinking: "hmm" },
        { type: "text", text: "On it." },
        { type: "tool_use", id: "t", name: "Bash", input: {} },
      ],
    },
  }),
  line({
    type: "user",
    sessionId: "old",
    timestamp: at,
    message: { content: [{ type: "tool_result", tool_use_id: "t", content: "ok" }] },
  }),
  line({
    type: "user",
    sessionId: "old",
    timestamp: at,
    message: { content: "<command-name>/compact</command-name>" },
  }),
  line({
    type: "user",
    sessionId: "old",
    timestamp: at,
    message: { content: [{ type: "text", text: "[Request interrupted by user]" }] },
  }),
  line({
    type: "assistant",
    sessionId: "old",
    timestamp: at,
    isSidechain: true,
    message: { content: [{ type: "text", text: "subagent" }] },
  }),
  "not json",
  "",
].join("\n");

describe("claudeTranscriptMessages", () => {
  it("keeps only what was typed and written back", () => {
    expect(claudeTranscriptMessages(transcript)).toEqual([
      { role: "user", text: "Fix the build", at },
      { role: "assistant", text: "On it.", at },
    ]);
  });
});

describe("retargetClaudeTranscript", () => {
  it("moves every entry to the new session and leaves other lines alone", () => {
    const lines = retargetClaudeTranscript(transcript, "new").split("\n");
    expect(lines.filter((l) => l.includes('"sessionId":"old"'))).toEqual([]);
    expect(lines.filter((l) => l.includes('"sessionId":"new"'))).toHaveLength(7);
    expect(lines.at(-2)).toBe("not json");
    expect(lines.at(0)).toBe(line({ type: "summary", summary: "x" }));
  });
});
