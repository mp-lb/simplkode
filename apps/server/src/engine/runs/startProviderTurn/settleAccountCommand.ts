import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { Run } from "@mp-lb/simplkode-contracts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";
import type { StartingRun } from "./turnStartState.ts";

/**
 * Settles a run whose message is an account command the provider handles itself (signing out),
 * or a compaction of a thread with no conversation. Returns whether it settled the run.
 */
export const makeSettleAccountCommand = (ctx: TurnStartContext & TurnStartRunControls) => {
  const { providerAuth, settleRunBeforeStart } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun) {
    const { projection, run, rootNode, attempt, providerThread, providerMessage } = starting;
    if (
      providerMessage.attachments.length === 0 &&
      providerMessage.text.trimStart().startsWith("/")
    ) {
      const isEmptyCompaction =
        providerMessage.text.trim().toLowerCase() === "/compact" && !projection.hasConversation;
      // Preparation may select a new provider; account commands still target the last native session.
      const nativeThreads = new Map(
        projection.providerThreads
          .filter(
            (candidate) => candidate.ownerNodeId === null && candidate.nativeThreadRef !== null,
          )
          .map((candidate) => [candidate.id, candidate]),
      );
      const previousNativeRun = projection.runs.reduce<Run | undefined>(
        (previous, candidate) =>
          candidate.ordinal < run.ordinal &&
          candidate.providerThreadId !== null &&
          nativeThreads.has(candidate.providerThreadId) &&
          (previous === undefined || candidate.ordinal > previous.ordinal)
            ? candidate
            : previous,
        undefined,
      );
      const nativeThread = nativeThreads.get(
        previousNativeRun?.providerThreadId ??
          projection.thread.activeProviderThreadId ??
          providerThread.id,
      );
      const authInstanceId = nativeThread?.providerInstanceId ?? run.providerInstanceId;
      const authResult = isEmptyCompaction
        ? null
        : yield* Effect.result(
            providerAuth.tryHandlePromptCommand({
              instanceId: authInstanceId,
              text: providerMessage.text,
              hasAttachments: false,
              // A scheduled delivery keeps its task author's createdBy.
              sentByPerson:
                providerMessage.createdBy === "user" &&
                providerMessage.scheduledTaskId === undefined,
            }),
          );
      if (isEmptyCompaction || authResult?._tag === "Failure" || authResult?.success) {
        const now = yield* DateTime.now;
        const failure = isEmptyCompaction
          ? makeProviderFailure({
              class: "validation_error",
              message: "Start a conversation before compacting this thread.",
            })
          : authResult?._tag === "Failure"
            ? makeProviderFailure({
                class: "permission_error",
                message: authResult.failure.detail,
              })
            : undefined;
        const status = failure === undefined ? "completed" : "failed";
        yield* settleRunBeforeStart({
          run,
          rootNode,
          attempt,
          turnItems: projection.turnItems,
          signal: isEmptyCompaction ? "empty-compaction" : "provider-sign-out",
          status,
          now,
          startedAt: now,
          providerInstanceId: authInstanceId,
          itemProviderThreadId: nativeThread?.id ?? providerThread.id,
          item:
            failure !== undefined
              ? {
                  type: "error",
                  title: isEmptyCompaction
                    ? "Cannot compact an empty thread"
                    : "Provider sign-out failed",
                  failure,
                }
              : {
                  type: "command_execution",
                  title: "Provider signed out",
                  input: providerMessage.text.trim(),
                  output: "Provider signed out",
                  exitCode: 0,
                },
          providerThreadUpdate: {
            ...providerThread,
            status:
              providerThread.status === "error"
                ? "error"
                : providerThread.nativeThreadRef === null
                  ? "not_loaded"
                  : "idle",
            updatedAt: now,
          },
        });
        return true;
      }
    }
    return false;
  });
};
