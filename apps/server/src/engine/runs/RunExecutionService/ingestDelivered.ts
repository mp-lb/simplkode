import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { RootRunState } from "./RootRunState.ts";

/** Stores one delivered provider event for the run, returning how many events it wrote. */
export const makeIngestDelivered = (ctx: RunExecutionContext) => {
  const { providerEventIngestor } = ctx;
  // Per-event ingestion avoids adding a span for every provider snapshot.
  const ingestDelivered = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    event: ProviderAdapter.ProviderAdapterEvent,
    deliveredEvent: ProviderAdapter.ProviderAdapterEvent,
  ) {
    const { providerThreadOwnerLost, rootTerminalSeen } = state;
    const rootTerminalAlreadySeen = yield* Ref.get(rootTerminalSeen);
    const isRootProviderThreadUpdate =
      event.type === "provider_thread.updated" &&
      event.providerThread.id === input.providerThread.id;
    const storedEvents = yield* providerEventIngestor.ingestNormalized({
      providerSessionId: input.providerSessionId,
      providerInstanceId: input.run.providerInstanceId,
      threadId: input.run.threadId,
      runId: input.run.id,
      nodeId: input.rootNode.id,
      event: deliveredEvent,
      ...(isRootProviderThreadUpdate
        ? rootTerminalAlreadySeen
          ? {
              writeIfProviderThreadOwner: {
                providerThreadId: input.providerThread.id,
                runId: input.run.id,
                activeAttemptId: input.attempt.id,
                expectedLastRunOrdinal: input.run.ordinal,
              },
            }
          : {
              writeIfRunCurrent: {
                runId: input.run.id,
                activeAttemptId: input.attempt.id,
                expectedStatus: "running" as const,
              },
            }
        : {}),
    });
    if (isRootProviderThreadUpdate && rootTerminalAlreadySeen && storedEvents.length === 0) {
      yield* Ref.set(providerThreadOwnerLost, true);
    }
    return storedEvents.length;
  });
  return { ingestDelivered };
};
