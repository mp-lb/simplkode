import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  OrchestrationV2ExecutionNode,
  OrchestrationV2PlanArtifact,
  OrchestrationV2PlanStep,
  OrchestrationV2TurnItem,
} from "@mp-lb/simplcode-contracts";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** Projecting Claude's to-do and task lists as plans. */
export const makeClaudeSessionPlans = (
  ctx: ClaudeSessionInput & ClaudeSessionState & ClaudeSessionEvents,
) => {
  const { emitProviderEvent, idAllocator, latestPlanByKind, resolveItemOrdinal } = ctx;
  const emitClaudePlanProjection = Effect.fnUntraced(function* (input: {
    readonly context: ActiveClaudeTurnContext;
    readonly nativeItemId: string;
    readonly kind: "todo_list";
    readonly steps?: ReadonlyArray<OrchestrationV2PlanStep>;
  }) {
    const updatedAt = yield* DateTime.now;
    const projectionNativeItemId = `${input.kind}:${input.nativeItemId}`;
    const existingPlanId = input.context.planIds.get(projectionNativeItemId);
    const planId =
      existingPlanId ??
      (yield* idAllocator.allocate.plan({
        threadId: input.context.input.threadId,
        runId: input.context.input.runId,
        driver: CLAUDE_PROVIDER,
      }));
    input.context.planIds.set(projectionNativeItemId, planId);
    const nodeId = idAllocator.derive.nodeFromProviderItem({
      driver: CLAUDE_PROVIDER,
      nativeItemId: projectionNativeItemId,
    });
    const nativeItemRef = {
      driver: CLAUDE_PROVIDER,
      nativeId: input.nativeItemId,
      strength: "strong" as const,
    };
    const ordinal = yield* resolveItemOrdinal(input.context, projectionNativeItemId);
    const steps = [...(input.steps ?? [])];
    const todoStatus = steps.every((step) => step.status === "completed")
      ? "completed"
      : "active";
    const plan: OrchestrationV2PlanArtifact = {
      id: planId,
      threadId: input.context.input.threadId,
      runId: input.context.input.runId,
      nodeId,
      kind: "todo_list",
      status: todoStatus,
      steps,
    };
    const node: OrchestrationV2ExecutionNode = {
      id: nodeId,
      threadId: input.context.input.threadId,
      runId: input.context.input.runId,
      parentNodeId: input.context.input.rootNodeId,
      rootNodeId: input.context.input.rootNodeId,
      kind: "todo_list",
      status: "completed",
      countsForRun: false,
      providerThreadId: input.context.input.providerThread.id,
      providerTurnId: input.context.providerTurnId,
      nativeItemRef,
      runtimeRequestId: null,
      checkpointScopeId: null,
      startedAt: updatedAt,
      completedAt: updatedAt,
    };
    const common = {
      id: idAllocator.derive.turnItemFromProviderItem({
        driver: CLAUDE_PROVIDER,
        nativeItemId: projectionNativeItemId,
      }),
      threadId: input.context.input.threadId,
      runId: input.context.input.runId,
      nodeId,
      providerThreadId: input.context.input.providerThread.id,
      providerTurnId: input.context.providerTurnId,
      nativeItemRef,
      parentItemId: null,
      ordinal,
      status: "completed" as const,
      title: null,
      startedAt: updatedAt,
      completedAt: updatedAt,
      updatedAt,
    };
    const turnItem: OrchestrationV2TurnItem = { ...common, type: "todo_list", planId, steps };
    const latestPlanKey = `${input.context.input.threadId}:${input.kind}`;
    const previousPlan = (yield* Ref.get(latestPlanByKind)).get(latestPlanKey);
    yield* Effect.all(
      [
        ...(previousPlan === undefined ||
        previousPlan.id === plan.id ||
        (previousPlan.kind !== "todo_list" && previousPlan.status === "completed")
          ? []
          : [
              emitProviderEvent({
                type: "plan.updated" as const,
                driver: CLAUDE_PROVIDER,
                plan: { ...previousPlan, status: "superseded" as const },
              }),
            ]),
        emitProviderEvent({ type: "node.updated", driver: CLAUDE_PROVIDER, node }),
        emitProviderEvent({ type: "plan.updated", driver: CLAUDE_PROVIDER, plan }),
        emitProviderEvent({ type: "turn_item.updated", driver: CLAUDE_PROVIDER, turnItem }),
      ],
      { concurrency: 1 },
    );
    yield* Ref.update(latestPlanByKind, (current) => {
      const updated = new Map(current);
      updated.set(latestPlanKey, plan);
      return updated;
    });
  });
  return { emitClaudePlanProjection };
};

export type ClaudeSessionPlans = ReturnType<typeof makeClaudeSessionPlans>;
