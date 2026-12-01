import { QueuedPromptId, type QueuedPrompt } from "@mp-lb/simplcode-sessions";
import type { ThreadProjection } from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";

/**
 * The prompts waiting for the current turn to end: the engine's queued runs,
 * next first, each with its user message. A queued prompt's id is its run's.
 */
export const toQueue = (projection: ThreadProjection): QueuedPrompt[] =>
  projection.runs
    .filter((run) => run.status === "queued")
    .toSorted(
      (a, b) =>
        (a.queuePosition ?? Number.MAX_SAFE_INTEGER) -
          (b.queuePosition ?? Number.MAX_SAFE_INTEGER) || a.ordinal - b.ordinal,
    )
    .flatMap((run) => {
      const message = projection.messages.find(
        (candidate) => candidate.id === run.userMessageId,
      );
      return message === undefined
        ? []
        : [
            {
              id: QueuedPromptId.make(run.id),
              text: message.text,
              attachmentNames: message.attachments.map(
                (attachment) => attachment.name,
              ),
              at: DateTime.formatIso(run.requestedAt),
            },
          ];
    });
