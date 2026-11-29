import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { PlanArtifact, PlanStep } from "@mp-lb/simplcode-contracts";
import type { AcpPlanUpdate } from "../../runtimeModel.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { nonEmptyText } from "../toolResults.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";

/** Projecting the agent's plans. */
export const makeAcpSessionPlans = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionEvents
    & AcpSessionAssistantText,
) => {
  const {
    closeTextStreams,
    driver,
    emitProviderEvent,
    idAllocator,
    plansBySessionId,
    providerNodeId,
    providerTurnItemId,
    resolveItemOrdinal,
  } = ctx;
  const emitPlan = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    update: AcpPlanUpdate,
    sessionScoped: boolean,
  ) {
    yield* closeTextStreams(context);
    let plans = sessionScoped ? plansBySessionId.get(context.nativeThreadId) : context.plans;
    if (plans === undefined) {
      plans = new Map();
      plansBySessionId.set(context.nativeThreadId, plans);
    }
    const existing = plans.get(update.nativePlanId);
    if (update.kind === "removed" && existing === undefined) return;
    const now = yield* DateTime.now;
    let planState = existing;
    if (planState === undefined) {
      const nativeItemId = `${context.nativeTurnId}:plan:${encodeURIComponent(update.nativePlanId)}`;
      planState = {
        id: yield* idAllocator.allocate.plan({
          threadId: context.input.threadId,
          runId: context.input.runId,
          driver,
        }),
        startedAt: now,
        origin: {
          runId: context.input.runId,
          rootNodeId: context.input.rootNodeId,
          providerThreadId: context.input.providerThread.id,
          providerTurnId: context.providerTurnId,
          nativeItemId,
          ordinal: yield* resolveItemOrdinal(context, nativeItemId),
        },
        latest: null,
      };
    }
    const { origin } = planState;
    const nodeId = providerNodeId(origin.nativeItemId);
    const turnItemId = providerTurnItemId(origin.nativeItemId);
    const planId = planState.id;
    const nativeItemRef = {
      driver,
      nativeId: origin.nativeItemId,
      strength: "weak" as const,
    };
    const base = {
      id: planId,
      threadId: context.input.threadId,
      runId: origin.runId,
      nodeId,
    } as const;
    let plan: PlanArtifact;
    if (update.kind === "removed") {
      if (planState.latest === null) return;
      plan = { ...planState.latest, status: "superseded" };
    } else if (update.kind === "items") {
      // A cancelled entry is not outstanding work, and plan steps have no
      // cancelled status, so drop it rather than show it as pending.
      const steps: ReadonlyArray<PlanStep> = update.plan.flatMap(
        (step, index) =>
          step.status === "cancelled"
            ? []
            : [
                {
                  id: `acp-step-${index + 1}`,
                  text: nonEmptyText(step.step, `Step ${index + 1}`),
                  status:
                    step.status === "inProgress"
                      ? "running"
                      : step.status === "completed"
                        ? "completed"
                        : "pending",
                },
              ],
      );
      const completed =
        update.plan.length > 0 && steps.every((step) => step.status === "completed");
      plan = {
        ...base,
        status: completed ? "completed" : "active",
        kind: "todo_list",
        steps,
        ...(update.explanation == null ? {} : { explanation: update.explanation }),
      };
    } else {
      // Simplcode: no plan mode, so a plan sent as a document isn't shown.
      return;
    }
    planState.latest = plan;
    plans.set(update.nativePlanId, planState);
    const completed = plan.status === "completed" || plan.status === "superseded";
    const nodeKind = "todo_list";
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node: {
        id: nodeId,
        threadId: context.input.threadId,
        runId: origin.runId,
        parentNodeId: origin.rootNodeId,
        rootNodeId: origin.rootNodeId,
        kind: nodeKind,
        status: completed ? "completed" : "running",
        countsForRun: false,
        providerThreadId: origin.providerThreadId,
        providerTurnId: origin.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: planState.startedAt,
        completedAt: completed ? now : null,
      },
    });
    yield* emitProviderEvent({ type: "plan.updated", driver, plan });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: turnItemId,
        threadId: context.input.threadId,
        runId: origin.runId,
        nodeId,
        providerThreadId: origin.providerThreadId,
        providerTurnId: origin.providerTurnId,
        nativeItemRef,
        parentItemId: null,
        ordinal: origin.ordinal,
        status: completed ? "completed" : "running",
        title: null,
        startedAt: planState.startedAt,
        completedAt: completed ? now : null,
        updatedAt: now,
        type: "todo_list" as const,
        planId,
        steps: plan.steps,
        ...(plan.explanation === undefined ? {} : { explanation: plan.explanation }),
      },
    });
  });
  return { emitPlan };
};

export type AcpSessionPlans = ReturnType<typeof makeAcpSessionPlans>;
