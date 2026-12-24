import type { ThreadProjection } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { toQueue } from "./toQueue.ts";

const at = DateTime.makeUnsafe("2026-12-02T10:00:00.000Z");

const run = (id: string, status: string, queuePosition: number | null) => ({
  id,
  ordinal: Number(id.slice(1)),
  status,
  queuePosition,
  userMessageId: `m-${id}`,
  requestedAt: at,
});

const message = (runId: string, text: string) => ({
  id: `m-${runId}`,
  text,
  attachments: runId === "r3" ? [{ name: "notes.md" }] : [],
});

const projection = {
  runs: [
    run("r1", "running", null),
    run("r3", "queued", 2),
    run("r2", "queued", 1),
  ],
  messages: [
    message("r1", "Do this"),
    message("r2", "Then this"),
    message("r3", "And this"),
  ],
} as unknown as ThreadProjection;

describe("toQueue", () => {
  it("lists queued runs' prompts, next first", () => {
    expect(toQueue(projection)).toEqual([
      {
        id: "r2",
        text: "Then this",
        attachmentNames: [],
        at: "2026-12-02T10:00:00.000Z",
      },
      {
        id: "r3",
        text: "And this",
        attachmentNames: ["notes.md"],
        at: "2026-12-02T10:00:00.000Z",
      },
    ]);
  });
});

it("identifies automatic follow-ups by metadata and preserves delivery order", () => {
  const text = "Background command completed (exit 143): head -2";
  const mixed = {
    runs: [
      run("r1", "queued", 2),
      run("r2", "queued", 1),
      run("r3", "queued", 3),
    ],
    messages: [
      message("r1", text),
      {
        ...message("r2", text),
        notification: {
          source: { kind: "command" },
          outcome: "failed",
          summary: "Command failed",
        },
      },
      {
        ...message("r3", "Task result"),
        delegatedCompletion: { taskIds: ["t1"] },
      },
    ],
  } as unknown as ThreadProjection;
  const queue = toQueue(mixed);
  expect(
    queue.map(({ id, text, systemSummary }) => [id, text, systemSummary]),
  ).toEqual([
    ["r2", text, "Background command failed"],
    ["r1", text, undefined],
    ["r3", "Task result", "Delegated work finished"],
  ]);
});
