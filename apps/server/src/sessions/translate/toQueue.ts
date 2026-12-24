import { QueuedPromptId, type QueuedPrompt } from "@mp-lb/simplkode-sessions";
import type { ThreadProjection } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";

const commandSummary = {
  completed: "Background command finished",
  failed: "Background command failed",
  cancelled: "Background command stopped",
  updated: "Background command updated",
  unknown: "Background command ended",
};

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
      if (!message) return [];
      const { notification, delegatedCompletion } = message;
      const systemSummary =
        notification?.source.kind === "command"
          ? commandSummary[notification.outcome]
          : (notification?.summary ??
            (delegatedCompletion ? "Delegated work finished" : undefined));
      return [
        {
          id: QueuedPromptId.make(run.id),
          text: message.text,
          ...(systemSummary === undefined ? {} : { systemSummary }),
          attachmentNames: message.attachments.map(
            (attachment) => attachment.name,
          ),
          at: DateTime.formatIso(run.requestedAt),
        },
      ];
    });
