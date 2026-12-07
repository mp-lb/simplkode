import { MessageId, RunId, type Run } from "@mp-lb/simplkode-contracts";
import { describe, expect, it } from "vite-plus/test";
import { heldRunsToRelease } from "./heldRunsToRelease.ts";

const heldRun = (id: string, messageId: string) =>
  ({
    id: RunId.make(id),
    status: "queued",
    queueHeld: true,
    userMessageId: MessageId.make(messageId),
  }) as unknown as Run;

const typed = heldRun("run:typed", "message:typed");
const fromAgent = heldRun("run:agent", "message:agent");
const messages = [
  { id: MessageId.make("message:typed"), createdBy: "user" as const },
  { id: MessageId.make("message:agent"), createdBy: "agent" as const },
];

describe("heldRunsToRelease", () => {
  it("keeps a person's queued messages held after an ordinary run", () => {
    expect(heldRunsToRelease([typed, fromAgent], messages, {})).toEqual([fromAgent]);
  });

  it("releases everything once a restart continuation completes", () => {
    expect(
      heldRunsToRelease([typed, fromAgent], messages, {
        restartContinuationOfRunId: RunId.make("run:cut"),
      }),
    ).toEqual([typed, fromAgent]);
  });
});
