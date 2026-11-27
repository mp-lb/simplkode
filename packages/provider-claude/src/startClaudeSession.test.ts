import type { query, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import { describe, expect, it, vi } from "vitest";
import { createMessageQueue } from "./createMessageQueue";
import { startClaudeSession } from "./startClaudeSession";

/** A stand-in for the SDK's query(): tests push the messages Claude would send. */
const createFakeQuery = () => {
  const output = createMessageQueue<SDKMessage>();
  const calls: Parameters<typeof query>[0][] = [];
  const interrupt = vi.fn(async () => undefined);
  const close = vi.fn(() => output.end());

  const fakeQuery = ((params: Parameters<typeof query>[0]) => {
    calls.push(params);
    return Object.assign(output.iterable, { interrupt, close });
  }) as unknown as typeof query;

  return { fakeQuery, output, calls, interrupt, close };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("startClaudeSession", () => {
  it("starts Claude in the session folder and resumes when asked", () => {
    const { fakeQuery, calls } = createFakeQuery();
    startClaudeSession(
      { cwd: "/work", resume: "s1", onEvent: () => {} },
      { query: fakeQuery },
    );

    expect(calls[0]?.options).toMatchObject({
      cwd: "/work",
      resume: "s1",
      includePartialMessages: true,
      permissionMode: "bypassPermissions",
      permissionPrompts: "none",
    });
  });

  it("feeds sent messages to Claude as user messages", async () => {
    const { fakeQuery, calls } = createFakeQuery();

    const session = startClaudeSession(
      { cwd: "/w", onEvent: () => {} },
      { query: fakeQuery },
    );

    session.send("Hello");

    const prompt = calls[0]?.prompt as AsyncIterable<unknown>;
    const first = await prompt[Symbol.asyncIterator]().next();
    expect(first.value).toMatchObject({
      type: "user",
      message: { role: "user", content: "Hello" },
    });
  });

  it("reports an interrupted turn as completed", async () => {
    const { fakeQuery, output } = createFakeQuery();
    const events: AgentEvent[] = [];

    const session = startClaudeSession(
      { cwd: "/w", onEvent: (event) => events.push(event) },
      { query: fakeQuery },
    );

    await session.interrupt();
    output.push({
      type: "result",
      subtype: "error_during_execution",
      is_error: true,
      errors: [],
    } as unknown as SDKMessage);

    await flush();

    expect(events).toEqual([{ type: "turn_completed" }]);
  });

  it("ends the session when Claude exits", async () => {
    const { fakeQuery, output } = createFakeQuery();
    const events: AgentEvent[] = [];
    startClaudeSession(
      { cwd: "/w", onEvent: (event) => events.push(event) },
      { query: fakeQuery },
    );

    output.end();
    await flush();
    expect(events).toEqual([{ type: "session_ended" }]);
  });
});
