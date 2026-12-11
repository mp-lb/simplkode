import { describe, expect, it } from "vitest";
import { SessionId } from "@mp-lb/simplkode-sessions";
import {
  archivedChatsToDelete,
  type Job,
  JobId,
  type SessionLabels,
} from "@mp-lb/simplkode-app";

const id = (n: number) =>
  SessionId.make(`0000000${n}-0000-4000-8000-000000000000`);

const labels = (n: number, archived: boolean): SessionLabels => ({
  id: id(n),
  snoozedUntil: null,
  archived,
  archivedAt: null,
  pinnedAt: null,
  pinPosition: null,
  tags: [],
  repos: [],
  readAt: null,
  notes: "",
  snoozeNote: "",
});

const cleanup = (n: number, state: Job["state"] = "failed"): Job => ({
  id: JobId.make(`1000000${n}-0000-4000-8000-000000000000`),
  task: { type: "clean_up_worktrees", sessionId: id(n), force: false },
  state,
  startedAt: "2026-12-01T00:00:00.000Z",
  finishedAt: null,
  progress: null,
  problems: [],
  error: null,
});

describe("archivedChatsToDelete", () => {
  it("picks the archived chats that aren't cleaning up", () => {
    expect(
      archivedChatsToDelete(
        [labels(1, true), labels(2, false), labels(3, true)],
        [cleanup(3)],
      ),
    ).toEqual([id(1)]);
  });

  it("doesn't hold back a chat whose cleanup is done", () => {
    expect(
      archivedChatsToDelete([labels(1, true)], [cleanup(1, "done")]),
    ).toEqual([id(1)]);
  });
});
