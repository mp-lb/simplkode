import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { describe, expect, it } from "vitest";
import { createClaudeMappingState } from "./ClaudeMappingState";
import { mapClaudeMessage } from "./mapClaudeMessage";

// Tests build only the fields the mapper reads.
const message = (value: Record<string, unknown>) => value as SDKMessage;

describe("mapClaudeMessage", () => {
  it("reports the Claude session id on init", () => {
    expect(
      mapClaudeMessage(
        message({ type: "system", subtype: "init", session_id: "s1" }),
        createClaudeMappingState(),
      ),
    ).toEqual([{ type: "session_started", providerSessionId: "s1" }]);
  });

  it("streams text deltas against the current message", () => {
    const state = createClaudeMappingState();

    const stream = (event: unknown) =>
      mapClaudeMessage(
        message({ type: "stream_event", parent_tool_use_id: null, event }),
        state,
      );

    expect(stream({ type: "message_start", message: { id: "m1" } })).toEqual(
      [],
    );

    expect(
      stream({
        type: "content_block_delta",
        delta: { type: "text_delta", text: "Hi" },
      }),
    ).toEqual([{ type: "text_delta", messageId: "m1", text: "Hi" }]);
  });

  it("joins text blocks that arrive as separate frames", () => {
    const state = createClaudeMappingState();

    const assistant = (block: unknown) =>
      mapClaudeMessage(
        message({
          type: "assistant",
          parent_tool_use_id: null,
          message: { id: "m1", content: [block] },
        }),
        state,
      );

    assistant({ type: "text", text: "One" });
    expect(assistant({ type: "text", text: "Two" })).toEqual([
      { type: "message_completed", messageId: "m1", text: "One\n\nTwo" },
    ]);

    expect(
      assistant({ type: "tool_use", id: "t1", name: "Read", input: { p: 1 } }),
    ).toEqual([
      { type: "tool_started", toolCallId: "t1", name: "Read", input: { p: 1 } },
    ]);
  });

  it("maps tool results", () => {
    expect(
      mapClaudeMessage(
        message({
          type: "user",
          parent_tool_use_id: null,
          message: {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: "t1",
                content: [{ type: "text", text: "done" }],
                is_error: true,
              },
            ],
          },
        }),
        createClaudeMappingState(),
      ),
    ).toEqual([
      {
        type: "tool_completed",
        toolCallId: "t1",
        output: "done",
        isError: true,
      },
    ]);
  });

  it("maps results to turn completion or failure", () => {
    const state = createClaudeMappingState();
    expect(
      mapClaudeMessage(
        message({ type: "result", subtype: "success", is_error: false }),
        state,
      ),
    ).toEqual([{ type: "turn_completed" }]);

    expect(
      mapClaudeMessage(
        message({
          type: "result",
          subtype: "error_during_execution",
          is_error: true,
          errors: ["Not logged in"],
        }),
        state,
      ),
    ).toEqual([{ type: "turn_failed", message: "Not logged in" }]);
  });

  it("leaves out subagent traffic", () => {
    expect(
      mapClaudeMessage(
        message({
          type: "assistant",
          parent_tool_use_id: "t1",
          message: { id: "m2", content: [{ type: "text", text: "x" }] },
        }),
        createClaudeMappingState(),
      ),
    ).toEqual([]);
  });
});
