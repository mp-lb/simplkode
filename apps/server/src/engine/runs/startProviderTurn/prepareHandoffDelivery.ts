import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ContextHandoff } from "@mp-lb/simplkode-contracts";
import {
  deliverContextHandoffs,
  withInlineContext,
} from "../../providerSessions/ContextHandoffDelivery.ts";
import { refusedBeforePrompt } from "../turnStartFailures.ts";
import type { RunningRecords } from "./buildRunningRecords.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import type { makePersistHandoff } from "./persistHandoff.ts";
import type { TurnContext } from "./resolveTurnContext.ts";
import type { TurnStart } from "./turnStartState.ts";

const RESUME_PROMPT = "Continue where you left off.";

/**
 * Builds the turn start that delivers the run's pending context with its first prompt, and the
 * callback run execution uses to take back inline context a dropped prompt never used.
 */
export const makePrepareHandoffDelivery = (modules: {
  readonly persistHandoff: ReturnType<typeof makePersistHandoff>;
}) => {
  const { persistHandoff } = modules;
  return Effect.fnUntraced(function* (
    turnStart: TurnStart,
    loaded: LoadedProviderThread,
    turnContext: TurnContext,
    running: RunningRecords,
  ) {
    const { projection, run, providerThread, session, runControls } = turnStart;
    const { slashCommand, restartNote, noteContinuation, userText } = turnStart;
    const { isCurrentAttemptInStatus } = runControls;
    const { effectiveHandoffs } = loaded;
    const { retryHandoff } = turnContext;
    const { budget, deliveredItemIds } = turnContext.handoffContext;
    const { runningProviderThread } = running;
    let inlineDeliveredHandoffs: ReadonlyArray<ContextHandoff> = [];
    let promptDroppedOnTerminal = false;
    const inlineDeliveryLock = yield* Semaphore.make(1);
    const retryHandoffIds = new Set(retryHandoff.handoffs.map((handoff) => handoff.id));
    const startWithHandoffs = Effect.fn("ProviderTurnStartService.startWithHandoffs")(
      function* (turnInput: Parameters<typeof session.startTurn>[0], compact = false) {
        const delivery = yield* deliverContextHandoffs({
          handoffs: [...effectiveHandoffs, ...retryHandoff.handoffs],
          deferInline: compact || slashCommand,
          providerThread: runningProviderThread,
          budget,
          alreadyDeliveredItemIds: deliveredItemIds,
          ...(session.injectHistory === undefined
            ? {}
            : {
                inject: (history: ProviderAdapter.ProviderAdapterHistoricalContext) =>
                  session.injectHistory!({
                    providerThread: runningProviderThread,
                    ...history,
                  }),
              }),
          persist: (handoff) => persistHandoff(turnStart, handoff),
        });
        if (!(yield* isCurrentAttemptInStatus("running"))) return;
        const start = compact ? session.compactThread! : session.startTurn;
        // Record inline handoffs before startTurn so an immediate dropped terminal can restore them.
        inlineDeliveredHandoffs = delivery.inlineHandoffs.map((handoff) =>
          retryHandoffIds.has(handoff.id) ? { ...handoff, status: "superseded" as const } : handoff,
        );
        const context = [delivery.context, restartNote]
          .filter((part) => part !== "")
          .join("\n\n");
        const { restartContinuationOfRunId: _resumedRunId, ...promptedInput } = turnInput;
        const startInput = noteContinuation ? promptedInput : turnInput;
        const { resume: _resume, ...contextInput } = startInput;
        const { message: resumeMessage, resume: _resumeIntent, ...resumeInput } = startInput;
        const missedAttachments =
          compact || slashCommand
            ? []
            : retryHandoff.attachments.filter(
                (missed) =>
                  !turnInput.message.attachments.some((current) => current.id === missed.id),
              );
        // Like pending history, pending images need a prompt; native resume carries none.
        const prompted = context !== "" || missedAttachments.length > 0;
        // A resume that must be prompted still needs a request, or the agent has nothing to do.
        const requestText =
          turnInput.resume && prompted && userText === "" ? RESUME_PROMPT : userText;
        const text = slashCommand ? userText : withInlineContext(context, requestText);
        const operation =
          turnInput.resume && !prompted
            ? (session.resumeTurn?.({ ...resumeInput, messageId: resumeMessage.messageId }) ??
              Effect.fail(
                new ProviderAdapter.ProviderResumeUnsupportedError({
                  driver: session.driver,
                  providerThreadId: providerThread.id,
                }),
              ))
            : start({
                ...(prompted ? contextInput : startInput),
                message: {
                  ...turnInput.message,
                  text,
                  ...(missedAttachments.length === 0
                    ? {}
                    : { attachments: [...missedAttachments, ...turnInput.message.attachments] }),
                },
                ...(text === userText
                  ? {}
                  : { inlineContextLength: text.length - userText.length }),
              });
        yield* operation.pipe(
          // Clear pending handoff markers for refused prompts so the next turn retains the native session.
          Effect.tapError((error) =>
            refusedBeforePrompt(error)
              ? delivery.unsent.pipe(
                  Effect.catchCause(() =>
                    Effect.logWarning("Failed to restore unsent context handoffs", {
                      runId: run.id,
                    }),
                  ),
                )
              : Effect.void,
          ),
        );
        // Serialize acceptance writes against dropped-terminal restoration so neither overwrites the other.
        yield* inlineDeliveryLock.withPermits(1)(
          Effect.gen(function* () {
            if (promptDroppedOnTerminal) return;
            // After provider acceptance, failed delivery bookkeeping must not stop live ingestion.
            yield* delivery.delivered.pipe(
              Effect.catchCause(() =>
                Effect.logWarning("Failed to record accepted context handoff delivery", {
                  runId: run.id,
                  deliveryStatus: "pending",
                }),
              ),
            );
          }),
        );
      },
      Effect.mapError((cause) =>
        cause._tag === "ProviderAdapterTurnStartError"
          ? cause
          : new ProviderAdapter.ProviderAdapterTurnStartError({
              driver: session.driver,
              threadId: projection.thread.id,
              providerThreadId: providerThread.id,
              runId: run.id,
              cause,
            }),
      ),
    );
    const loadDroppedInlineHandoffs = () =>
      inlineDeliveryLock.withPermits(1)(
        Effect.sync(() => {
          promptDroppedOnTerminal = true;
          return inlineDeliveredHandoffs;
        }),
      );
    return { startWithHandoffs, loadDroppedInlineHandoffs };
  });
};
