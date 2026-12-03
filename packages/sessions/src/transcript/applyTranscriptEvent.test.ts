import { describe, expect, it } from "vitest";
import type { Entry } from "./Entry.ts";
import type { Transcript } from "./Transcript.ts";
import { applyTranscriptEvent } from "./applyTranscriptEvent.ts";
import { SessionId } from "../session/SessionId.ts";
import { ProviderId } from "../provider/ProviderId.ts";
import { QueuedPromptId } from "./QueuedPromptId.ts";

const session = {
  id: SessionId.make("s1"),
  title: "Fix the build",
  status: "running",
  model: { provider: ProviderId.make("claude"), model: "claude-opus-5-5" },
  access: "full",
  parentId: null,
  takesMessages: true,
  lastReplyAt: null,
  lastMessagedAt: null,
  createdAt: "2026-11-28T00:00:00.000Z",
  updatedAt: "2026-11-28T00:00:00.000Z",
} satisfies Transcript["session"];

const assistant = (text: string, streaming: boolean): Entry => ({
  type: "assistant",
  id: "a1",
  at: "2026-11-28T00:00:01.000Z",
  text,
  streaming,
});

const snapshot: Transcript = {
  session,
  entries: [assistant("Hel", true)],
  requests: [],
  queue: [],
};

describe("applyTranscriptEvent", () => {
  it("ignores changes until the snapshot arrives", () => {
    expect(
      applyTranscriptEvent(null, {
        type: "entry",
        entry: assistant("Hi", false),
      }),
    ).toBeNull();
  });

  it("starts from the snapshot", () => {
    expect(
      applyTranscriptEvent(null, { type: "snapshot", transcript: snapshot }),
    ).toBe(snapshot);
  });

  it("replaces the entry with the same id", () => {
    const next = applyTranscriptEvent(snapshot, {
      type: "entry",
      entry: assistant("Hello", false),
    });

    expect(next?.entries).toEqual([assistant("Hello", false)]);
  });

  it("appends a new entry", () => {
    const notice: Entry = {
      type: "notice",
      id: "n1",
      at: "2026-11-28T00:00:02.000Z",
      tone: "info",
      text: "Stopped",
    };

    const next = applyTranscriptEvent(snapshot, {
      type: "entry",
      entry: notice,
    });

    expect(next?.entries).toEqual([assistant("Hel", true), notice]);
  });

  it("replaces the session summary and the pending requests", () => {
    const idle = { ...session, status: "idle" as const };

    expect(
      applyTranscriptEvent(snapshot, { type: "session", session: idle })
        ?.session,
    ).toBe(idle);

    expect(
      applyTranscriptEvent(snapshot, { type: "requests", requests: [] })
        ?.requests,
    ).toEqual([]);
  });

  it("replaces the queue", () => {
    const queue = [
      {
        id: QueuedPromptId.make("r2"),
        text: "Then this",
        attachmentNames: ["notes.md"],
        at: "2026-11-28T00:00:00.000Z",
      },
    ];

    expect(
      applyTranscriptEvent(snapshot, { type: "queue", queue })?.queue,
    ).toBe(queue);
  });
});
