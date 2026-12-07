import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";

/** The session call that starts the run's provider turn: a resume, a compaction or a new turn. */
export function providerTurnStart(input: RunExecutionServiceStartRootRunInput) {
  const turnInput = {
    appThread: input.appThread,
    threadId: input.run.threadId,
    runId: input.run.id,
    runOrdinal: input.run.ordinal,
    providerTurnOrdinal: input.providerTurnOrdinal,
    ...(input.nativeThreadHasTurns === undefined
      ? {}
      : { nativeThreadHasTurns: input.nativeThreadHasTurns }),
    ...(input.run.restartContinuationOfRunId === undefined
      ? {}
      : {
          restartContinuationOfRunId: input.run.restartContinuationOfRunId,
        }),
    attemptId: input.attemptId,
    rootNodeId: input.rootNode.id,
    providerThread: input.providerThread,
    message: input.message,
    modelSelection: input.modelSelection,
    runtimePolicy: input.runtimePolicy,
    ...(input.conversation === undefined ? {} : { conversation: input.conversation }),
  };
  const compact =
    input.message.attachments.length === 0 &&
    input.message.text.trim().toLowerCase() === "/compact";
  const { message: _message, ...resumeInput } = turnInput;
  const startTurn =
    input.resume === true
      ? (input.session.resumeTurn?.({ ...resumeInput, messageId: input.message.messageId }) ??
        Effect.fail(
          new ProviderAdapter.ProviderAdapterTurnStartError({
            driver: input.session.driver,
            threadId: input.run.threadId,
            providerThreadId: input.providerThread.id,
            runId: input.run.id,
            cause: new ProviderAdapter.ProviderResumeUnsupportedError({
              driver: input.session.driver,
              providerThreadId: input.providerThread.id,
            }),
          }),
        ))
      : compact
        ? (input.session.compactThread?.(turnInput) ??
          Effect.fail(
            new ProviderAdapter.ProviderAdapterTurnStartError({
              driver: input.session.driver,
              threadId: input.run.threadId,
              providerThreadId: input.providerThread.id,
              runId: input.run.id,
              cause: new ProviderAdapter.ProviderCompactionUnsupportedError({
                driver: input.session.driver,
                providerThreadId: input.providerThread.id,
              }),
            }),
          ))
        : input.session.startTurn(turnInput);
  return startTurn;
}
