import {
  ProviderId,
  QueuedPromptId,
  SessionId,
  type Entry,
  type Transcript,
} from "@mp-lb/simplkode-sessions";
import { describe, expect, it } from "vite-plus/test";

import { diffTranscript } from "./diffTranscript.ts";

const entry = (id: string, text: string): Entry => ({
  type: "assistant",
  id,
  at: "2026-11-28T00:00:00.000Z",
  text,
  streaming: false,
});

const transcript = (
  entries: Entry[],
  status: "idle" | "running" = "running",
): Transcript => ({
  session: {
    id: SessionId.make("s1"),
    title: "Session",
    status,
    model: { provider: ProviderId.make("claude"), model: "claude-haiku-5-5" },
    access: "full",
    parentId: null,
    takesMessages: true,
    lastReplyAt: null,
    lastMessagedAt: null,
    createdAt: "2026-11-28T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
  },
  entries,
  requests: [],
  queue: [],
});

describe("diffTranscript", () => {
  it("starts with a snapshot", () => {
    const next = transcript([entry("a", "Hi")]);

    expect(diffTranscript(null, next)).toEqual([
      { type: "snapshot", transcript: next },
    ]);
  });

  it("sends only the entries that changed or were added", () => {
    const previous = transcript([entry("a", "Hi"), entry("b", "Hel")]);
    const next = transcript([
      entry("a", "Hi"),
      entry("b", "Hello"),
      entry("c", "More"),
    ]);

    expect(diffTranscript(previous, next)).toEqual([
      { type: "entry", entry: entry("b", "Hello") },
      { type: "entry", entry: entry("c", "More") },
    ]);
  });

  it("sends the session when its summary changes", () => {
    const previous = transcript([], "running");
    const next = transcript([], "idle");

    expect(diffTranscript(previous, next)).toEqual([
      { type: "session", session: next.session },
    ]);
  });

  it("resends everything when history is rewritten", () => {
    const previous = transcript([entry("a", "Hi"), entry("b", "There")]);
    const next = transcript([entry("b", "There")]);

    expect(diffTranscript(previous, next)).toEqual([
      { type: "snapshot", transcript: next },
    ]);
  });

  it("sends the whole queue when it changes", () => {
    const previous = transcript([]);
    const queue = [
      {
        id: QueuedPromptId.make("r2"),
        text: "Then this",
        attachmentNames: [],
        at: "2026-11-28T00:00:00.000Z",
      },
    ];

    expect(diffTranscript(previous, { ...previous, queue })).toEqual([
      { type: "queue", queue },
    ]);
  });

  it("sends nothing when nothing changed", () => {
    const previous = transcript([entry("a", "Hi")]);

    expect(diffTranscript(previous, transcript([entry("a", "Hi")]))).toEqual(
      [],
    );
  });
});
