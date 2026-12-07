import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ContextHandoff } from "@mp-lb/simplkode-contracts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/** Records a context handoff's delivery state for the starting run. */
export const makePersistHandoff = (ctx: TurnStartContext) => {
  const { eventSink, idAllocator } = ctx;
  return Effect.fn("ProviderTurnStartService.persist")(function* (
    turnStart: TurnStart,
    handoff: ContextHandoff,
  ) {
    const { projection, run } = turnStart;
    const updatedAt = yield* DateTime.now;
    yield* eventSink.write({
      events: [
        {
          id: yield* idAllocator.allocate.event({
            threadId: projection.thread.id,
          }),
          type: "context-handoff.updated",
          threadId: projection.thread.id,
          runId: run.id,
          providerInstanceId: run.providerInstanceId,
          occurredAt: updatedAt,
          payload: { ...handoff, updatedAt },
        },
      ],
    });
  });
};
