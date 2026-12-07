import {
  ContextHandoff,
  type TurnItem,
  type Run,
  ProviderInstanceId,
  ProviderThreadId,
  RunId,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import {
  DEFAULT_HANDOFF_TOKEN_CAP,
  handoffTokenCapConfig,
  handoffByteCap,
  handoffCoverage,
  historicalMessage,
  renderHistory,
  selectHistory,
} from "@mp-lb/simplkode-provider-core/server/handoffBudget";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";

class ContextHandoffPrepareError extends Schema.TaggedError<ContextHandoffPrepareError>()(
  "ContextHandoffPrepareError",
  {
    threadId: ThreadId,
    targetRunId: RunId,
    fromProviderThreadIds: Schema.Array(ProviderThreadId),
    toProviderThreadId: ProviderThreadId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to prepare context handoff for run ${this.targetRunId} in thread ${this.threadId}.`;
  }
}

const ContextHandoffServiceError = Schema.Union([ContextHandoffPrepareError]);
type ContextHandoffServiceError = typeof ContextHandoffServiceError.Type;

interface ContextHandoffServiceShape {
  readonly prepareProviderHandoff: (input: {
    readonly threadId: ThreadId;
    readonly targetRunId: RunId;
    readonly fromProviderThreadIds: ReadonlyArray<ProviderThreadId>;
    readonly toProviderThreadId: ProviderThreadId;
    readonly fromProviderInstanceId: ProviderInstanceId;
    readonly toProviderInstanceId: ProviderInstanceId;
    readonly coveredRunOrdinals: ContextHandoff["coveredRunOrdinals"];
    readonly runs?: ReadonlyArray<Run>;
    readonly strategy: Extract<
      ContextHandoff["strategy"],
      "delta_since_target_last_seen" | "full_thread_summary"
    >;
    readonly items: ReadonlyArray<TurnItem>;
    readonly createdAt: DateTime.Utc;
  }) => Effect.Effect<ContextHandoff, ContextHandoffServiceError>;
}

export class ContextHandoffService extends Context.Service<
  ContextHandoffService,
  ContextHandoffServiceShape
>()("simplkode/engine/ContextHandoffService") {}

const makeContextHandoffService = Effect.fn("engine.ContextHandoffService.layer")(
  function* () {
    const idAllocator = yield* IdAllocator.IdAllocator;
    const historyBudget = handoffByteCap(
      yield* handoffTokenCapConfig.pipe(Effect.orElseSucceed(() => DEFAULT_HANDOFF_TOKEN_CAP)),
    );

    const prepareProviderHandoff = Effect.fn(
      "engine.contextHandoff.prepareProviderHandoff",
    )(function* (input: {
      readonly threadId: ThreadId;
      readonly targetRunId: RunId;
      readonly fromProviderThreadIds: ReadonlyArray<ProviderThreadId>;
      readonly toProviderThreadId: ProviderThreadId;
      readonly fromProviderInstanceId: ProviderInstanceId;
      readonly toProviderInstanceId: ProviderInstanceId;
      readonly coveredRunOrdinals: ContextHandoff["coveredRunOrdinals"];
      readonly runs?: ReadonlyArray<Run>;
      readonly strategy: Extract<
        ContextHandoff["strategy"],
        "delta_since_target_last_seen" | "full_thread_summary"
      >;
      readonly items: ReadonlyArray<TurnItem>;
      readonly createdAt: DateTime.Utc;
    }) {
      const handoffId = yield* idAllocator.allocate
        .contextHandoff({
          threadId: input.threadId,
          fromProviderInstanceId: input.fromProviderInstanceId,
          toProviderInstanceId: input.toProviderInstanceId,
        })
        .pipe(
          Effect.mapError(
            (cause) =>
              new ContextHandoffPrepareError({
                threadId: input.threadId,
                targetRunId: input.targetRunId,
                fromProviderThreadIds: Array.from(input.fromProviderThreadIds),
                toProviderThreadId: input.toProviderThreadId,
                cause,
              }),
          ),
        );
      const runStatuses = new Map(input.runs?.map((run) => [run.id, run.status]));
      const coverage = handoffCoverage(input);
      const selected = selectHistory({
        messages: input.items.flatMap((item) => {
          const message = historicalMessage(item);
          return message === null
            ? []
            : [
                {
                  ...message,
                  ...(item.runId === null ? {} : { runStatus: runStatuses.get(item.runId) }),
                },
              ];
        }),
        coverage,
        budget: historyBudget,
      });
      return {
        id: handoffId,
        threadId: input.threadId,
        targetRunId: input.targetRunId,
        fromProviderThreadIds: Array.from(input.fromProviderThreadIds),
        toProviderThreadId: input.toProviderThreadId,
        coveredRunOrdinals: input.coveredRunOrdinals,
        strategy: input.strategy,
        status: "ready",
        summaryMessageId: null,
        summaryText: renderHistory(selected.messages, selected.context),
        history: {
          messages: selected.messages,
          coverage,
          omittedItems: selected.omittedItems,
          omittedItemIds: selected.omittedItemIds,
        },
        createdByProviderInstanceId: null,
        createdAt: input.createdAt,
        updatedAt: input.createdAt,
      } satisfies ContextHandoff;
    });

    return ContextHandoffService.of({
      prepareProviderHandoff,
    });
  },
);

export const layer: Layer.Layer<ContextHandoffService, never, IdAllocator.IdAllocator> =
  Layer.effect(ContextHandoffService, makeContextHandoffService());
