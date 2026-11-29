
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as ServerConfig from "../../config.ts";
import * as ProviderAuthService from "../../provider/ProviderAuthService.ts";
import type * as ServerSettings from "../../serverSettings.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as ContextHandoffService from "../providerSessions/ContextHandoffService.ts";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProjectionStore from "../storage/projections/ProjectionStore.ts";
import * as ProviderSessionManager from "../providerSessions/ProviderSessionManager.ts";
import * as RunExecutionService from "./RunExecutionService.ts";
import * as RuntimePolicy from "../providerSessions/RuntimePolicy.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";
import { NodeId, RunAttemptId, RunId, ThreadId } from "@mp-lb/simplcode-contracts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import {
  isProviderTurnStartRunStateMissingError,
  ProviderTurnStartError,
  ProviderTurnStartRunStateMissingError,
} from "./turnStartFailures.ts";
import { makeTurnStartContext } from "./turnStartContext.ts";
import { makeTurnStartRunControls } from "./turnStartRunControls.ts";
import { makeStartProviderTurn } from "./startProviderTurn.ts";
export {
  ProviderTurnStartError,
  abandonedProviderTurns,
  isProviderTurnStartError,
  isProviderTurnStartRunStateMissingError,
} from "./turnStartFailures.ts";

const START_GAVE_UP_MESSAGE =
  "T3 Code could not start this turn. Send the message again; if it keeps failing, check the server logs.";

export interface ProviderTurnStartServiceV2Shape {
  readonly start: (input: {
    readonly threadId: ThreadId;
    readonly runId: RunId;
    readonly willRetry?: boolean;
  }) => Effect.Effect<void, ProviderTurnStartError>;
  readonly failStartingRun: (input: {
    readonly threadId: ThreadId;
    readonly runId: RunId;
    readonly attemptId: RunAttemptId;
    readonly rootNodeId: NodeId;
    readonly message?: string;
  }) => Effect.Effect<void, ProviderTurnStartError | ProviderTurnStartRunStateMissingError>;
}

export class ProviderTurnStartServiceV2 extends Context.Service<
  ProviderTurnStartServiceV2,
  ProviderTurnStartServiceV2Shape
>()("t3/orchestration-v2/ProviderTurnStartService/ProviderTurnStartServiceV2") {}

export const layer: Layer.Layer<
  ProviderTurnStartServiceV2,
  never,
  | EventSink.EventSinkV2
  | ContextHandoffService.ContextHandoffServiceV2
  | IdAllocator.IdAllocatorV2
  | ServerConfig.ServerConfig
  | ServerSettings.ServerSettingsService
  | ProviderAuthService.ProviderAuthService
  | ProjectionStore.ProjectionStoreV2
  | ProviderSessionManager.ProviderSessionManagerV2
  | RunExecutionService.RunExecutionServiceV2
  | RuntimePolicy.RuntimePolicyV2
  | TurnItemPositionStore.TurnItemPositionStoreV2
> = Layer.effect(
  ProviderTurnStartServiceV2,
  Effect.gen(function* () {
    const turnStartContext = yield* makeTurnStartContext();
    const turnStartRunControls = makeTurnStartRunControls(turnStartContext);
    const startProviderTurn = makeStartProviderTurn({
      ...turnStartContext,
      ...turnStartRunControls,
    });
    const { projectionStore } = turnStartContext;
    const { settleRunBeforeStart } = turnStartRunControls;
    const { startTurn } = startProviderTurn;

    return ProviderTurnStartServiceV2.of({
      start: startTurn,
      failStartingRun: Effect.fn("ProviderTurnStartService.failStartingRun")(
        function* ({ threadId, runId, attemptId, rootNodeId, message }) {
          const projection = yield* projectionStore.getTurnStartContext(threadId, runId);
          const run = projection.runs.find((candidate) => candidate.id === runId);
          if (
            run === undefined ||
            run.status !== "starting" ||
            run.activeAttemptId !== attemptId ||
            run.rootNodeId !== rootNodeId
          )
            return;
          const rootNode = projection.nodes.find((candidate) => candidate.id === run.rootNodeId);
          const attempt = projection.attempts.find(
            (candidate) => candidate.id === run.activeAttemptId,
          );
          if (rootNode === undefined || attempt === undefined) {
            return yield* new ProviderTurnStartRunStateMissingError({ runId });
          }
          yield* settleRunBeforeStart({
            run,
            rootNode,
            attempt,
            turnItems: projection.turnItems,
            signal: "provider-turn-start-failure",
            status: "failed",
            now: yield* DateTime.now,
            providerInstanceId: run.providerInstanceId,
            itemProviderThreadId: run.providerThreadId,
            item: {
              type: "error",
              title: "Turn failed to start",
              failure: makeProviderFailure({ message: message ?? START_GAVE_UP_MESSAGE }),
            },
          });
        },
        (effect, { runId }) =>
          effect.pipe(
            Effect.mapError((cause) =>
              isProviderTurnStartRunStateMissingError(cause)
                ? cause
                : new ProviderTurnStartError({ runId, cause }),
            ),
          ),
      ),
    });
  }),
);
