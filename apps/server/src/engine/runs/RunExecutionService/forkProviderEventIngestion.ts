import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { isSubagentAppThread } from "@mp-lb/simplkode-contracts";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import { closeIdleFlush } from "./closeIdleFlush.ts";
import type { makeFailRootRunAfterIngestion } from "./failRootRunAfterIngestion.ts";
import type { makeFinalizeRootRun } from "./finalizeRootRun.ts";
import type { makeFlushIdleAssistantText } from "./flushIdleAssistantText.ts";
import type { makeIngestEvent } from "./ingestEvent.ts";
import type { RootRunState } from "./RootRunState.ts";
import { routeEvent } from "./routeEvent.ts";
import { RunExecutionIngestError } from "./RunExecutionIngestError.ts";
import { shouldStopProviderEventIngestion } from "./shouldStopProviderEventIngestion.ts";

/**
 * Forks the fiber that consumes the run's provider events until its turns settle, then
 * finalizes the run, or fails it when ingestion fails.
 */
export const makeForkProviderEventIngestion = (
  ctx: RunExecutionContext,
  modules: ReturnType<typeof makeFailRootRunAfterIngestion> &
    ReturnType<typeof makeFinalizeRootRun> &
    ReturnType<typeof makeFlushIdleAssistantText> &
    ReturnType<typeof makeIngestEvent>,
) => {
  const { eventSink } = ctx;
  const { failRootRunAfterIngestion, finalizeRootRun, flushIdleAssistantText, ingestEvent } =
    modules;
  const forkProviderEventIngestion = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
  ) {
    const { eventSubscription, idleFlushTicks, rootTerminalSeen, terminalEvent } = state;
    return yield* eventSink
      .consumeProviderEvents(
        eventSubscription.events.pipe(
          Stream.merge(Stream.fromQueue(idleFlushTicks), { haltStrategy: "left" }),
        ),
        (event) =>
          event.type === "idle_flush"
            ? flushIdleAssistantText(input, state, event.at)
            : Effect.gen(function* () {
                yield* ingestEvent(input, state, yield* routeEvent(state, event));
              }),
        shouldStopProviderEventIngestion(input, state),
        Ref.get(rootTerminalSeen).pipe(Effect.map((seen) => !seen)),
        { threadId: input.run.threadId, delegated: isSubagentAppThread(input.appThread) },
      )
      .pipe(
        Effect.ensuring(closeIdleFlush(state)),
        Effect.mapError((cause) => new RunExecutionIngestError({ runId: input.run.id, cause })),
        Effect.flatMap(() =>
          Effect.gen(function* () {
            const terminal = yield* Ref.get(terminalEvent);
            if (terminal === null) {
              // A session release interrupts or fails the stream; a clean
              // end without a terminal means the run would never settle.
              return yield* new RunExecutionIngestError({
                runId: input.run.id,
                cause: new ProviderAdapter.ProviderAdapterEventStreamError({
                  driver: input.providerThread.driver,
                  providerSessionId: input.providerSessionId,
                  raisedByEngine: true,
                  cause: "Provider event stream ended without a root terminal.",
                }),
              });
            }
            yield* finalizeRootRun(input, state, terminal);
          }),
        ),
        // Server shutdown interrupts the subscription and leaves the run to
        // restart recovery; every other failure fails the run.
        Effect.catchCauseIf(
          (cause) => !Cause.hasInterruptsOnly(cause),
          (cause) => failRootRunAfterIngestion(input, state, cause),
        ),
        Effect.ensuring(eventSubscription.close),
        Effect.forkDetach,
      );
  });
  return { forkProviderEventIngestion };
};
