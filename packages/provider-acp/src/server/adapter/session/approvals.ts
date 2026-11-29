import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type {
  ExecutionNode,
  ProviderApprovalDecision,
  ProviderUserInputAnswers,
  RuntimeRequest,
  TurnItem,
} from "@mp-lb/simplcode-contracts";
import { parsePermissionRequest } from "../../runtimeModel.ts";
import { acpClientExecuteDisposition } from "../../clientPolicy.ts";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { type PendingRuntimeRequest, providerRequestKind } from "../approvals.ts";
import type { AcpAdapterUserInputRequest } from "../flavor.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionAssistantText } from "./assistantText.ts";
import type { AcpSessionAgentRequests } from "./agentRequests.ts";

/**
 * Approvals, questions and client requests: permission requests, elicitations and what the
 * client policy denies.
 */
export const makeAcpSessionApprovals = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionState
    & AcpSessionTransport
    & AcpSessionEvents
    & AcpSessionAssistantText
    & AcpSessionAgentRequests,
) => {
  const {
    acknowledgeNativeResponse,
    activeTurn,
    awaitRequestTurn,
    clientPolicyGrants,
    closeTextStreams,
    driver,
    emitProviderEvent,
    flavor,
    idAllocator,
    input,
    latestRuntimePolicyCell,
    pendingRuntimeRequests,
    providerNodeId,
    providerTurnItemId,
    registerNativeResponseAcknowledgement,
    resolveItemOrdinal,
    runRuntimeCallbackAtGeneration,
    turnAttachedCell,
  } = ctx;
  const activeContext = Effect.gen(function* () {
    const context = yield* Ref.get(activeTurn);
    if (context === null) {
      return yield* new EffectAcpErrors.AcpTransportError({
        detail: "ACP agent requested input without an active turn",
        cause: "No active ACP turn",
      });
    }
    return context;
  });

  const beginApprovalRequest = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
    params: EffectAcpSchema.RequestPermissionRequest,
    generation: number,
    transportRequestId: string,
  ) {
    yield* closeTextStreams(context);
    const parsed = parsePermissionRequest(params);
    const approvalOptions = flavor.approvalOptions?.(params);
    const nativeRequestId = params.toolCall.toolCallId;
    const requestId = yield* idAllocator.allocate.runtimeRequest({
      driver,
      providerTurnId: context.providerTurnId,
      nativeRequestId,
    });
    const decision = yield* Deferred.make<ProviderApprovalDecision>();
    const nativeResponseAcknowledgement = yield* Deferred.make<
      void,
      EffectAcpErrors.AcpError
    >();
    yield* registerNativeResponseAcknowledgement(
      generation,
      transportRequestId,
      nativeResponseAcknowledgement,
    );
    const now = yield* DateTime.now;
    const nodeId = idAllocator.derive.approvalNode({ requestId });
    const requestKind = providerRequestKind(parsed.kind);
    const nativeItemRef = { driver, nativeId: nativeRequestId, strength: "weak" as const };
    const ordinal = yield* resolveItemOrdinal(
      context,
      `${context.nativeTurnId}:approval:${nativeRequestId}`,
    );
    const runtimeRequest: RuntimeRequest = {
      id: requestId,
      nodeId,
      providerTurnId: context.providerTurnId,
      nativeRequestRef: nativeItemRef,
      kind: requestKind,
      status: "pending",
      responseCapability: {
        type: "live",
        providerSessionId: input.providerSessionId,
      },
      createdAt: now,
      resolvedAt: null,
    };
    const node: ExecutionNode = {
      id: nodeId,
      threadId: context.input.threadId,
      runId: context.input.runId,
      parentNodeId: context.input.rootNodeId,
      rootNodeId: context.input.rootNodeId,
      kind: "approval_request",
      status: "waiting",
      countsForRun: false,
      providerThreadId: context.input.providerThread.id,
      providerTurnId: context.providerTurnId,
      nativeItemRef,
      runtimeRequestId: requestId,
      checkpointScopeId: null,
      startedAt: now,
      completedAt: null,
    };
    const turnItem: TurnItem = {
      id: idAllocator.derive.approvalTurnItem({ requestId }),
      threadId: context.input.threadId,
      runId: context.input.runId,
      nodeId,
      providerThreadId: context.input.providerThread.id,
      providerTurnId: context.providerTurnId,
      nativeItemRef,
      parentItemId: null,
      ordinal,
      status: "waiting",
      title: null,
      startedAt: now,
      completedAt: null,
      updatedAt: now,
      type: "approval_request",
      requestId,
      requestKind,
      ...(parsed.detail === undefined ? {} : { prompt: parsed.detail }),
      ...(approvalOptions === undefined ? {} : { options: approvalOptions }),
    };
    yield* Ref.update(pendingRuntimeRequests, (current) => {
      const updated = new Map(current);
      updated.set(String(requestId), {
        type: "approval",
        generation,
        nativeResponseAcknowledgement,
        requestId,
        transportRequestId,
        decision,
        runtimeRequest,
        node,
        turnItem,
      });
      return updated;
    });
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node,
    });
    yield* emitProviderEvent({
      type: "runtime_request.updated",
      driver,
      threadId: context.input.threadId,
      runtimeRequest,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem,
    });
    return {
      context,
      decision,
      nativeResponseAcknowledgement,
      requestId,
      transportRequestId,
    } as const;
  });

  const beginUserInputRequest = Effect.fnUntraced(function* (
    request: AcpAdapterUserInputRequest,
    generation: number,
    transportRequestId: string,
  ) {
    const context = yield* activeContext;
    yield* closeTextStreams(context);
    const requestId = yield* idAllocator.allocate.runtimeRequest({
      driver,
      providerTurnId: context.providerTurnId,
      nativeRequestId: request.nativeRequestId,
    });
    const answers = yield* Deferred.make<ProviderUserInputAnswers | null>();
    const nativeResponseAcknowledgement = yield* Deferred.make<
      void,
      EffectAcpErrors.AcpError
    >();
    yield* registerNativeResponseAcknowledgement(
      generation,
      transportRequestId,
      nativeResponseAcknowledgement,
    );
    const now = yield* DateTime.now;
    const nodeId = providerNodeId(request.nativeItemId);
    const turnItemId = providerTurnItemId(request.nativeItemId);
    const nativeItemRef = {
      driver,
      nativeId: request.nativeItemId,
      strength: "weak" as const,
    };
    const ordinal = yield* resolveItemOrdinal(context, request.nativeItemId);
    const runtimeRequest: RuntimeRequest = {
      id: requestId,
      nodeId,
      providerTurnId: context.providerTurnId,
      nativeRequestRef: {
        driver,
        nativeId: request.nativeRequestId,
        strength: "weak",
      },
      kind: "user_input",
      status: "pending",
      responseCapability: {
        type: "live",
        providerSessionId: input.providerSessionId,
      },
      createdAt: now,
      resolvedAt: null,
    };
    const node: ExecutionNode = {
      id: nodeId,
      threadId: context.input.threadId,
      runId: context.input.runId,
      parentNodeId: context.input.rootNodeId,
      rootNodeId: context.input.rootNodeId,
      kind: "user_input_request",
      status: "waiting",
      countsForRun: false,
      providerThreadId: context.input.providerThread.id,
      providerTurnId: context.providerTurnId,
      nativeItemRef,
      runtimeRequestId: requestId,
      checkpointScopeId: null,
      startedAt: now,
      completedAt: null,
    };
    const turnItem: TurnItem = {
      id: turnItemId,
      threadId: context.input.threadId,
      runId: context.input.runId,
      nodeId,
      providerThreadId: context.input.providerThread.id,
      providerTurnId: context.providerTurnId,
      nativeItemRef,
      parentItemId: null,
      ordinal,
      status: "waiting",
      title: null,
      startedAt: now,
      completedAt: null,
      updatedAt: now,
      type: "user_input_request",
      requestId,
      questions: [...request.questions],
    };
    yield* Ref.update(pendingRuntimeRequests, (current) => {
      const updated = new Map(current);
      updated.set(String(requestId), {
        type: "user_input",
        generation,
        nativeResponseAcknowledgement,
        requestId,
        transportRequestId,
        answers,
        runtimeRequest,
        node,
        turnItem,
      });
      return updated;
    });
    yield* emitProviderEvent({
      type: "node.updated",
      driver,
      node,
    });
    yield* emitProviderEvent({
      type: "runtime_request.updated",
      driver,
      threadId: context.input.threadId,
      runtimeRequest,
    });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem,
    });
    return {
      answers,
      context,
      nativeResponseAcknowledgement,
      requestId,
      transportRequestId,
    } as const;
  });

  const requestUserInputWithAdmission = Effect.fn(
    "AcpAdapter.requestUserInputWithAdmission",
  )(
    function* (
      generation: number,
      request: Effect.Effect<AcpAdapterUserInputRequest>,
      transportRequestId: string,
    ) {
      if (!(yield* awaitRequestTurn(generation))) {
        return { answers: null, acknowledgeNativeResponse: Effect.void };
      }
      return yield* runRuntimeCallbackAtGeneration(
        generation,
        request.pipe(
          Effect.flatMap((value) =>
            beginUserInputRequest(value, generation, transportRequestId),
          ),
        ),
      ).pipe(
        Effect.flatMap((pending) => {
          if (Option.isNone(pending)) return Effect.never;
          const { answers, requestId, transportRequestId } = pending.value;
          return Deferred.await(answers).pipe(
            Effect.flatMap((result) =>
              runRuntimeCallbackAtGeneration(generation, Effect.succeed(result)).pipe(
                Effect.flatMap((checked) =>
                  Option.isSome(checked)
                    ? Effect.succeed({
                        acknowledgeNativeResponse: acknowledgeNativeResponse(
                          generation,
                          transportRequestId,
                        ),
                        answers: checked.value,
                      })
                    : Effect.never,
                ),
              ),
            ),
            Effect.ensuring(
              runRuntimeCallbackAtGeneration(
                generation,
                Ref.update(pendingRuntimeRequests, (current) => {
                  const updated = new Map(current);
                  updated.delete(String(requestId));
                  return updated;
                }),
              ).pipe(Effect.asVoid),
            ),
          );
        }),
      );
    },
    Effect.mapError(
      (cause) =>
        new EffectAcpErrors.AcpTransportError({
          detail: "Failed to handle ACP user input request",
          cause,
        }),
    ),
  );

  const cancelPendingRuntimeRequests = Effect.fnUntraced(function* () {
    const waiting = turnAttachedCell.value;
    turnAttachedCell.value = yield* Deferred.make<boolean>();
    yield* Deferred.succeed(waiting, false);
    const requests = yield* Ref.modify(pendingRuntimeRequests, (current) => [
      [...current.values()],
      new Map<string, PendingRuntimeRequest>(),
    ]);
    if (requests.length === 0) return;

    const now = yield* DateTime.now;
    yield* Effect.forEach(
      requests,
      (request) =>
        Effect.gen(function* () {
          const cancelled = yield* request.type === "approval"
            ? Deferred.succeed(request.decision, "cancel")
            : Deferred.succeed(request.answers, null);
          if (!cancelled) return;

          yield* emitProviderEvent({
            type: "runtime_request.updated",
            driver,
            threadId: request.node.threadId,
            runtimeRequest: {
              ...request.runtimeRequest,
              status: "cancelled",
              resolvedAt: now,
            },
          });
          yield* emitProviderEvent({
            type: "node.updated",
            driver,
            node: {
              ...request.node,
              status: "cancelled",
              completedAt: now,
            },
          });
          yield* emitProviderEvent({
            type: "turn_item.updated",
            driver,
            turnItem: {
              ...request.turnItem,
              status: "cancelled",
              completedAt: now,
              updatedAt: now,
            },
          });
        }),
      { concurrency: 1, discard: true },
    );
  });

  // Post-settle background work retains the latest turn policy.
  const clientPolicyContext = Effect.map(Ref.get(activeTurn), (context) => ({
    policy: context?.input.runtimePolicy ?? latestRuntimePolicyCell.value,
    turnKey: context === null ? null : String(context.providerTurnId),
  }));

  const denyClientRequest = (operation: string, disposition: "ask" | "deny") =>
    Effect.logWarning("ACP client policy denied a client-mediated operation", {
      operation,
      disposition,
    }).pipe(
      Effect.andThen(
        Effect.fail(
          EffectAcpErrors.AcpRequestError.internalError(
            disposition === "ask"
              ? `The active Simplcode runtime policy requires approval for ${operation}. Request permission with session/request_permission before retrying.`
              : `The active Simplcode runtime policy does not allow ${operation}.`,
          ),
        ),
      ),
    );

  const guardClientTerminalCreate = clientPolicyContext.pipe(
    Effect.flatMap(({ policy, turnKey }) => {
      const disposition = acpClientExecuteDisposition(policy);
      if (
        disposition === "allow" ||
        (disposition === "ask" && clientPolicyGrants.allowsExecute(turnKey))
      ) {
        return Effect.void;
      }
      return denyClientRequest("terminal/create", disposition);
    }),
  );
  return {
    activeContext,
    beginApprovalRequest,
    beginUserInputRequest,
    requestUserInputWithAdmission,
    cancelPendingRuntimeRequests,
    clientPolicyContext,
    denyClientRequest,
    guardClientTerminalCreate,
  };
};

export type AcpSessionApprovals = ReturnType<typeof makeAcpSessionApprovals>;
