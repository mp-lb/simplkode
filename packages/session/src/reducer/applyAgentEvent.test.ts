import { describe, expect, it } from "vitest";
import { createTestSession } from "../testing/createTestSession";
import { applyAgentEvent } from "./applyAgentEvent";

const context = { now: "2026-01-02T00:00:00.000Z", newId: () => "new-id" };

describe("applyAgentEvent", () => {
  it("records the provider session id", () => {
    const { session } = applyAgentEvent(
      createTestSession(),
      { type: "session_started", providerSessionId: "claude-1" },
      context,
    );

    expect(session.providerSessionId).toBe("claude-1");
  });

  it("accumulates streamed text, then replaces it with the final text", () => {
    let session = createTestSession();
    for (const text of ["Hel", "lo"])
      session = applyAgentEvent(
        session,
        { type: "text_delta", messageId: "m1", text },
        context,
      ).session;

    expect(session.items).toEqual([
      { kind: "assistant_message", id: "m1", text: "Hello", streaming: true },
    ]);

    const applied = applyAgentEvent(
      session,
      { type: "message_completed", messageId: "m1", text: "Hello." },
      context,
    );

    expect(applied.session.items).toEqual([
      { kind: "assistant_message", id: "m1", text: "Hello.", streaming: false },
    ]);

    expect(applied.changedItems).toHaveLength(1);
  });

  it("skips empty completed messages", () => {
    const session = createTestSession();

    const applied = applyAgentEvent(
      session,
      { type: "message_completed", messageId: "m1", text: "" },
      context,
    );

    expect(applied.session).toBe(session);
  });

  it("tracks a tool call from start to result", () => {
    const started = applyAgentEvent(
      createTestSession(),
      { type: "tool_started", toolCallId: "t1", name: "Bash", input: { a: 1 } },
      context,
    ).session;

    const { session } = applyAgentEvent(
      started,
      {
        type: "tool_completed",
        toolCallId: "t1",
        output: "ok",
        isError: false,
      },
      context,
    );

    expect(session.items).toEqual([
      {
        kind: "tool_call",
        id: "t1",
        name: "Bash",
        input: { a: 1 },
        output: "ok",
        status: "completed",
      },
    ]);
  });

  it("settles open items and goes idle when the turn completes", () => {
    const session = createTestSession({
      items: [
        { kind: "assistant_message", id: "m1", text: "Hi", streaming: true },
        {
          kind: "tool_call",
          id: "t1",
          name: "Bash",
          input: {},
          output: null,
          status: "running",
        },
      ],
    });

    const applied = applyAgentEvent(
      session,
      { type: "turn_completed" },
      context,
    );

    expect(applied.session.status).toBe("idle");
    expect(applied.changedItems).toEqual([
      { kind: "assistant_message", id: "m1", text: "Hi", streaming: false },
      expect.objectContaining({ id: "t1", status: "failed" }),
    ]);
  });

  it("adds an error item when the turn fails", () => {
    const applied = applyAgentEvent(
      createTestSession(),
      { type: "turn_failed", message: "Boom" },
      context,
    );

    expect(applied.session.status).toBe("error");
    expect(applied.session.items).toEqual([
      { kind: "error", id: "new-id", message: "Boom" },
    ]);
  });
});
