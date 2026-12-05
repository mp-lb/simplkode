import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpProtocol from "@mp-lb/simplcode-effect-acp/protocol";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type * as AcpSessionRuntime from "../../AcpSessionRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  type AcpToolCallState,
  parsePermissionRequest,
  withTrackedChangedPaths,
  withTrackedPermissionToolCall,
  withUnknownChangedPaths,
} from "../../runtimeModel.ts";
import {
  acpMcpToolApprovalElicitationDisposition,
  acpPermissionDisposition,
  unknownRecord,
} from "../../clientPolicy.ts";
import {
  type ElicitationQuestionForm,
  parseElicitationForm,
  withOptionalChoices,
} from "../../elicitationForm.ts";
import { selectAutoApprovedPermissionOption, selectPermissionOptionId } from "../approvals.ts";
import { isOrchestrationMcpPermissionRequest } from "../mcp.ts";
import type { AcpAdapterUserInputRequest } from "../flavor.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionToolOutput } from "./toolOutput.ts";
import type { AcpSessionWakes } from "./wakes.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionAgentRequests } from "./agentRequests.ts";
import type { AcpSessionCarryover } from "./carryover.ts";
import type { AcpSessionUpdates } from "./updates.ts";
import type { AcpSessionApprovals } from "./approvals.ts";

/**
 * Wiring a runtime's handlers: session updates, permission and elicitation requests, terminals
 * and late session setup.
 */
export const makeAcpSessionRuntimeHandlers = (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionTerminals
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionTransport
    & AcpSessionBackgroundTasks
    & AcpSessionEvents
    & AcpSessionToolOutput
    & AcpSessionWakes
    & AcpSessionTurns
    & AcpSessionAgentRequests
    & AcpSessionCarryover
    & AcpSessionUpdates
    & AcpSessionApprovals,
) => {
  const {
    acknowledgeNativeResponse,
    activeContext,
    activeInteractionMode,
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    activeTurn,
    applyLateBackgroundMutation,
    awaitRequestTurn,
    backgroundCommandTurn,
    beginApprovalRequest,
    clientPolicyContext,
    clientPolicyGrants,
    clientTerminals,
    finalizeTurn,
    finishRegisteredBackgroundTool,
    finishSubagentFromNotice,
    flavor,
    followsAgentWorkStateCell,
    guardClientTerminalCreate,
    handledBackgroundTaskIdsInActiveTurn,
    holdingAgentRequest,
    input,
    lateSessionSetup,
    latestRuntimePolicyCell,
    markSessionCompacted,
    mcpSessions,
    nextElicitationOrdinal,
    pendingRuntimeRequests,
    postSettleContinuationEnabledCell,
    projectAcpRuntimeSessionUpdate,
    publishSessionConfiguration,
    recordWakeReport,
    refreshModelSwitchCapabilityCell,
    registerNativeResponseAcknowledgement,
    reportProviderRetry,
    requestUserInputWithAdmission,
    resetPublishedCatalogKey,
    rootForegroundWorkCell,
    runRuntimeCallbackAtGeneration,
    runtimeScopeCell,
    sessionScope,
    stoppedRunQuarantine,
    toolOutputText,
    unreadToolCalls,
  } = ctx;
  const wireAcpRuntimeTerminalHandlers = Effect.fnUntraced(function* (
    targetRuntime: AcpSessionRuntime.AcpSessionRuntime["Service"],
  ) {
    if (clientTerminals === undefined) return;
    yield* targetRuntime.handleCreateTerminal((request) =>
      guardClientTerminalCreate.pipe(Effect.andThen(clientTerminals.create(request))),
    );
    yield* targetRuntime.handleTerminalOutput(clientTerminals.output);
    yield* targetRuntime.handleTerminalWaitForExit(clientTerminals.waitForExit);
    yield* targetRuntime.handleTerminalKill(clientTerminals.kill);
    yield* targetRuntime.handleTerminalRelease(clientTerminals.release);
  });

  // The adopted response never passes through the raw session-update
  // handler, so this is its one catalog publication.
  const adoptLateSessionSetup = Effect.fnUntraced(function* (
    targetRuntime: AcpSessionRuntime.AcpSessionRuntime["Service"],
    result: AcpSessionRuntime.AcpSessionRuntimeStartResult,
  ) {
    const current = yield* Ref.get(activeSessionSetup);
    if (current === null || current.sessionId !== result.sessionId) {
      return;
    }
    yield* Ref.set(activeSessionSetup, result);
    yield* resetPublishedCatalogKey;
    // The selection was configured against the provisional setup's
    // options, so the next turn re-applies it against the real ones.
    yield* Ref.set(activeSelection, null);
    yield* Ref.set(activeInteractionMode, null);
    yield* refreshModelSwitchCapabilityCell.value;
    yield* publishSessionConfiguration(targetRuntime);
  });

  const wireAcpRuntimeHandlers = Effect.fnUntraced(function* (
    targetRuntime: AcpSessionRuntime.AcpSessionRuntime["Service"],
    handlerGeneration: number,
    handlerOptions: {
      readonly sessionUpdates?: boolean;
      readonly terminals?: boolean;
      readonly scope?: Scope.Scope;
    } = {},
  ) {
    yield* targetRuntime.getEvents().pipe(
      Stream.runForEach((event) => {
        if (event._tag === "EventStreamBarrier") {
          return Deferred.succeed(event.acknowledge, undefined).pipe(Effect.asVoid);
        }
        return runRuntimeCallbackAtGeneration(
          handlerGeneration,
          Effect.andThen(
            event._tag === "ConfigOptionsUpdated"
              ? refreshModelSwitchCapabilityCell.value
              : event._tag === "SessionSetupAdopted"
                ? Effect.suspend(() => {
                    const adopt = adoptLateSessionSetup(targetRuntime, event.result);
                    if (lateSessionSetup.openSessionConfigured) return adopt;
                    lateSessionSetup.pending = adopt;
                    return Effect.void;
                  })
                : Effect.void,
            flavor.onSessionEvent?.(event, input.runtimePolicy.cwd ?? process.cwd()) ??
              Effect.void,
          ),
        ).pipe(Effect.asVoid);
      }),
      Effect.forkIn(handlerOptions.scope ?? runtimeScopeCell.value ?? sessionScope),
    );
    const requestUserInput = (
      request: AcpAdapterUserInputRequest,
      requestContext: EffectAcpProtocol.AcpRequestContext,
    ) =>
      requestUserInputWithAdmission(
        handlerGeneration,
        Effect.succeed(request),
        requestContext.requestId,
      );
    const clientFileSystem = flavor.clientFileSystem;
    if (clientFileSystem !== undefined) {
      yield* targetRuntime.handleReadTextFile((request) =>
        clientPolicyContext.pipe(
          Effect.flatMap(({ policy }) => clientFileSystem.readTextFile(request, policy.cwd)),
        ),
      );
      const writeTextFile = clientFileSystem.writeTextFile;
      if (writeTextFile !== undefined) {
        yield* targetRuntime.handleWriteTextFile((request) =>
          clientPolicyContext.pipe(
            Effect.flatMap(({ policy }) => writeTextFile(request, policy.cwd)),
          ),
        );
      }
    }
    if (handlerOptions.terminals !== false) {
      yield* wireAcpRuntimeTerminalHandlers(targetRuntime);
    }
    if (handlerOptions.sessionUpdates !== false) {
      yield* targetRuntime.handleSessionUpdate((rawNotification) =>
        projectAcpRuntimeSessionUpdate(handlerGeneration, rawNotification),
      );
    }
    yield* targetRuntime.handleRequestPermission((nativeParams, requestContext) =>
      Effect.gen(function* () {
        if (
          postSettleContinuationEnabledCell.value &&
          flavor.wakeOnDetachedRequest &&
          nativeParams.sessionId !== (yield* Ref.get(activeSessionId))
        ) {
          return { outcome: { outcome: "cancelled" } } as const;
        }
        const trackedTurn = yield* Ref.get(activeTurn);
        const params =
          trackedTurn !== null && nativeParams.sessionId === (yield* Ref.get(activeSessionId))
            ? withTrackedPermissionToolCall(
                nativeParams,
                trackedTurn.tools.get(nativeParams.toolCall.toolCallId),
              )
            : nativeParams;
        const transportRequestId = requestContext.requestId;
        const permissionQuestion = flavor.extractPermissionQuestion?.(params);
        if (permissionQuestion !== undefined) {
          const userInput = yield* requestUserInputWithAdmission(
            handlerGeneration,
            Effect.succeed({
              nativeItemId: `${params.sessionId}:question:${params.toolCall.toolCallId}`,
              nativeMethod: "session/request_permission",
              nativeRequestId: params.toolCall.toolCallId,
              nativeSessionId: params.sessionId,
              questions: [permissionQuestion.question],
            }),
            transportRequestId,
          );
          const response =
            userInput.answers === null
              ? undefined
              : permissionQuestion.respond(userInput.answers);
          yield* userInput.acknowledgeNativeResponse;
          return response ?? ({ outcome: { outcome: "cancelled" } } as const);
        }
        const answerableParams =
          flavor.answerablePermissionOptions === undefined
            ? params
            : { ...params, options: flavor.answerablePermissionOptions(params) };
        const dispositionFor = (
          policy: ProviderAdapter.ProviderAdapterRuntimePolicy,
          request: EffectAcpSchema.RequestPermissionRequest,
          knownTool: AcpToolCallState | undefined,
          httpMcpActive: boolean,
        ) => {
          if (
            httpMcpActive &&
            unknownRecord(policy.sandboxPolicy)?.type !== "readOnly" &&
            isOrchestrationMcpPermissionRequest(request, knownTool)
          ) {
            return "allow" as const;
          }
          return (flavor.permissionDisposition ?? acpPermissionDisposition)(policy, request);
        };
        // Kiro leaves the kind off the permission request for a `tool_call` it already
        // sent, so policy takes it and the call's changed paths from that tool. Tool ids
        // are only unique within a session and these are the root session's tools, so
        // callers pass no tool for another session's request.
        const policyRequest = (knownTool: AcpToolCallState | undefined) =>
          withTrackedChangedPaths(
            params.toolCall.kind == null && knownTool?.kind !== undefined
              ? { ...params, toolCall: { ...params.toolCall, kind: knownTool.kind } }
              : params,
            unreadToolCalls.has(params.sessionId, params.toolCall.toolCallId)
              ? withUnknownChangedPaths(knownTool, params.toolCall.toolCallId)
              : knownTool,
          );
        const permissionThreadId = trackedTurn?.input.threadId ?? input.threadId;
        const httpMcpActive =
          (flavor.acceptsUnadvertisedHttpMcp === true ||
            (yield* Ref.get(activeSessionSetup))?.initializeResult.agentCapabilities
              ?.mcpCapabilities?.http === true) &&
          permissionThreadId !== null &&
          (yield* mcpSessions.read(permissionThreadId)) !== undefined;
        const arrivalTool =
          trackedTurn !== null && params.sessionId === (yield* Ref.get(activeSessionId))
            ? trackedTurn.tools.get(params.toolCall.toolCallId)
            : undefined;
        if (
          (followsAgentWorkStateCell.value &&
            dispositionFor(
              latestRuntimePolicyCell.value,
              policyRequest(arrivalTool),
              arrivalTool,
              httpMcpActive,
            ) === "ask") ||
          (postSettleContinuationEnabledCell.value && flavor.wakeOnDetachedRequest)
        ) {
          if (!(yield* awaitRequestTurn(handlerGeneration)))
            return { outcome: { outcome: "cancelled" } } as const;
        }
        const admitted = yield* runRuntimeCallbackAtGeneration(
          handlerGeneration,
          Effect.gen(function* () {
            const context = followsAgentWorkStateCell.value
              ? yield* Ref.get(activeTurn)
              : yield* activeContext;
            const knownTool =
              params.sessionId === (yield* Ref.get(activeSessionId))
                ? context?.tools.get(params.toolCall.toolCallId)
                : undefined;
            const disposition = dispositionFor(
              context?.input.runtimePolicy ?? latestRuntimePolicyCell.value,
              policyRequest(knownTool),
              knownTool,
              httpMcpActive,
            );
            if (disposition === "allow") {
              const optionId = selectAutoApprovedPermissionOption(answerableParams);
              return {
                _tag: "Immediate" as const,
                response:
                  optionId === undefined
                    ? ({ outcome: { outcome: "cancelled" } } as const)
                    : ({ outcome: { outcome: "selected", optionId } } as const),
              };
            }
            if (disposition === "deny") {
              const optionId = selectPermissionOptionId(answerableParams, "decline");
              return {
                _tag: "Immediate" as const,
                response:
                  optionId === undefined
                    ? ({ outcome: { outcome: "cancelled" } } as const)
                    : ({ outcome: { outcome: "selected", optionId } } as const),
              };
            }
            return {
              _tag: "Pending" as const,
              pending: yield* beginApprovalRequest(
                yield* activeContext,
                params,
                handlerGeneration,
                transportRequestId,
              ),
            };
          }),
        );
        if (Option.isNone(admitted)) {
          return yield* Effect.never;
        }
        if (admitted.value._tag === "Immediate") {
          const response = admitted.value.response;
          const checked = yield* runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              const nativeResponseAcknowledgement = yield* Deferred.make<
                void,
                EffectAcpErrors.AcpError
              >();
              yield* registerNativeResponseAcknowledgement(
                handlerGeneration,
                transportRequestId,
                nativeResponseAcknowledgement,
              );
              return response;
            }),
          );
          return Option.isSome(checked) ? checked.value : yield* Effect.never;
        }
        const {
          context,
          decision: pendingDecision,
          requestId,
          transportRequestId: pendingTransportRequestId,
        } = admitted.value.pending;
        const parsedPermission = parsePermissionRequest(params);
        const answered = yield* Deferred.await(pendingDecision).pipe(
          Effect.ensuring(
            runRuntimeCallbackAtGeneration(
              handlerGeneration,
              Ref.update(pendingRuntimeRequests, (current) => {
                const updated = new Map(current);
                updated.delete(String(requestId));
                return updated;
              }),
            ).pipe(Effect.asVoid),
          ),
        );
        // A card that never offered "this session" (Kiro's, whose
        // allow_always saves a workspace rule) cannot be answered with
        // it by a stale client or a hand-made respond call.
        const offeredOptions = flavor.approvalOptions?.(params);
        const decision =
          answered === "acceptForSession" &&
          offeredOptions !== undefined &&
          !offeredOptions.some((option) => option.decision === "acceptForSession")
            ? "accept"
            : answered;
        if (decision === "accept" || decision === "acceptForSession") {
          clientPolicyGrants.recordApproval({
            toolKind: parsedPermission.kind,
            scope: decision === "acceptForSession" ? "session" : "turn",
            turnKey: String(context.providerTurnId),
          });
        }
        const response = (() => {
          if (decision === "cancel") {
            return { outcome: { outcome: "cancelled" } } as const;
          }
          const optionId = selectPermissionOptionId(answerableParams, decision);
          return optionId === undefined
            ? ({ outcome: { outcome: "cancelled" } } as const)
            : ({ outcome: { outcome: "selected", optionId } } as const);
        })();
        const checked = yield* runRuntimeCallbackAtGeneration(
          handlerGeneration,
          Effect.succeed(response),
        );
        if (Option.isNone(checked)) return yield* Effect.never;
        yield* acknowledgeNativeResponse(handlerGeneration, pendingTransportRequestId);
        return checked.value;
      }).pipe(
        Effect.mapError(
          (cause) =>
            new EffectAcpErrors.AcpTransportError({
              detail: "Failed to handle an ACP permission request",
              cause,
            }),
        ),
        holdingAgentRequest(handlerGeneration),
      ),
    );
    yield* targetRuntime.handleElicitation((params, requestContext) =>
      Effect.gen(function* () {
        const transportRequestId = requestContext.requestId;
        if (
          params.mode === "form" &&
          (unknownRecord(params._meta)?.codex_approval_kind === "mcp_tool_call" ||
            transportRequestId.startsWith("mcp_tool_call_approval_"))
        ) {
          const mcpApprovalDisposition = yield* runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              const context = yield* activeContext;
              const disposition = acpMcpToolApprovalElicitationDisposition(
                context.input.runtimePolicy,
                params,
                transportRequestId,
              );
              if (disposition === undefined || disposition === "ask") {
                return disposition;
              }
              const nativeResponseAcknowledgement = yield* Deferred.make<
                void,
                EffectAcpErrors.AcpError
              >();
              yield* registerNativeResponseAcknowledgement(
                handlerGeneration,
                transportRequestId,
                nativeResponseAcknowledgement,
              );
              return disposition;
            }),
          );
          if (Option.isNone(mcpApprovalDisposition)) return yield* Effect.never;
          if (mcpApprovalDisposition.value === "allow") {
            return { action: "accept", content: {} } as const;
          }
        }
        if (
          params.mode === "url" &&
          "url" in params &&
          typeof params.url === "string" &&
          "elicitationId" in params &&
          typeof params.elicitationId === "string"
        ) {
          const { elicitationId, url } = params;
          const admitted = yield* runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              const nativeResponseAcknowledgement = yield* Deferred.make<
                void,
                EffectAcpErrors.AcpError
              >();
              yield* registerNativeResponseAcknowledgement(
                handlerGeneration,
                transportRequestId,
                nativeResponseAcknowledgement,
              );
              const accepted = yield* (
                flavor.onUrlElicitation?.({
                  elicitationId,
                  url,
                  message: params.message,
                }) ?? Effect.succeed(false)
              );
              return accepted
                ? ({ action: "accept" } as const)
                : ({ action: "decline" } as const);
            }),
          );
          if (Option.isNone(admitted)) return yield* Effect.never;
          return admitted.value;
        }
        if (params.mode !== "form" || !("requestedSchema" in params)) {
          return { action: "decline" } as const;
        }
        const nativeForm = flavor.extractElicitationForm?.(params);
        const parsedForm =
          nativeForm === undefined
            ? parseElicitationForm(params.requestedSchema, params.message, {
                allowOther: unknownRecord(params._meta)?.["cognition.ai/allowOther"] === true,
              })
            : undefined;
        const form: ElicitationQuestionForm | undefined =
          nativeForm !== undefined
            ? withOptionalChoices(nativeForm, params.requestedSchema)
            : parsedForm === undefined
              ? undefined
              : {
                  questions: parsedForm.questions,
                  respond: (answers) => {
                    const content = parsedForm.content(answers);
                    return content === undefined
                      ? { action: "cancel" }
                      : { action: "accept", content };
                  },
                };
        if (form === undefined) return { action: "decline" } as const;
        const elicitationScopeId =
          "sessionId" in params ? params.sessionId : `request:${params.requestId}`;

        const userInput = yield* requestUserInputWithAdmission(
          handlerGeneration,
          Effect.gen(function* () {
            const ordinal = yield* Ref.getAndUpdate(
              nextElicitationOrdinal,
              (current) => current + 1,
            );
            const nativeRequestId = `${elicitationScopeId}:elicitation:${ordinal}`;
            return {
              nativeItemId: nativeRequestId,
              nativeRequestId,
              questions: form.questions,
            };
          }),
          transportRequestId,
        );
        const response =
          userInput.answers === null
            ? ({ action: "cancel" } as const)
            : form.respond(userInput.answers);
        yield* userInput.acknowledgeNativeResponse;
        return response;
      }).pipe(holdingAgentRequest(handlerGeneration)),
    );
    if (flavor.registerExtensions !== undefined) {
      yield* flavor.registerExtensions({
        runtime: targetRuntime,
        reportProviderRetry: (notice) =>
          runRuntimeCallbackAtGeneration(handlerGeneration, reportProviderRetry(notice)).pipe(
            Effect.asVoid,
          ),
        requestUserInput,
        finishSubagent: (notice) =>
          runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              if (yield* Ref.get(stoppedRunQuarantine)) return;
              if ((yield* Ref.get(activeSessionId)) !== notice.sessionId) return;
              yield* finishSubagentFromNotice(notice);
            }),
          ).pipe(Effect.asVoid),
        markSessionCompacted: (sessionId) =>
          runRuntimeCallbackAtGeneration(
            handlerGeneration,
            markSessionCompacted(sessionId),
          ).pipe(Effect.asVoid),
        reportForegroundWork: (notice) =>
          runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              if (yield* Ref.get(stoppedRunQuarantine)) return;
              if ((yield* Ref.get(activeSessionId)) === notice.sessionId) {
                rootForegroundWorkCell.value = notice.state;
              }
              const context = yield* Ref.get(activeTurn);
              if (
                context === null ||
                context.finalized ||
                context.interrupted ||
                context.nativeThreadId !== notice.sessionId
              )
                return;
              if (notice.state === "running") {
                context.workAccepted = true;
              } else if (context.workAccepted) {
                yield* Deferred.succeed(context.foregroundIdle, undefined);
                yield* finalizeTurn(context, "completed");
              }
            }),
          ).pipe(Effect.asVoid),
        applyBackgroundTaskMutation: (incoming) =>
          runRuntimeCallbackAtGeneration(
            handlerGeneration,
            Effect.gen(function* () {
              if (yield* Ref.get(stoppedRunQuarantine)) return;
              if ((yield* Ref.get(activeSessionId)) !== incoming.sessionId) return;
              const context = yield* backgroundCommandTurn(incoming.taskId);
              let mutation = incoming;
              if (
                incoming.status !== "running" &&
                context !== undefined &&
                (incoming.report?.kind === "command" ||
                  context.backgroundCommands.has(incoming.taskId))
              ) {
                const previous = context.backgroundCommands.get(incoming.taskId);
                const toolCallId = context.toolCallIdsByBackgroundTaskId.get(incoming.taskId);
                const tool =
                  toolCallId === undefined ? undefined : context.tools.get(toolCallId);
                const output =
                  incoming.output ??
                  previous?.output ??
                  (tool === undefined ? undefined : toolOutputText(tool));
                // Missing exit codes decode as success; they cannot undo a known failure.
                const completion = {
                  status: previous?.status === "failed" ? "failed" : incoming.status,
                  ...(output === undefined ? {} : { output }),
                };
                context.backgroundCommands.set(incoming.taskId, completion);
                mutation = { ...incoming, ...completion };
              }
              if (
                mutation.status !== "running" &&
                mutation.report !== undefined &&
                !(yield* Ref.get(handledBackgroundTaskIdsInActiveTurn)).has(mutation.taskId)
              ) {
                yield* recordWakeReport(mutation.taskId, {
                  ...mutation.report,
                  outcome: mutation.status,
                });
              }
              yield* applyLateBackgroundMutation(mutation.sessionId, mutation);
              if (mutation.status !== "running") {
                yield* finishRegisteredBackgroundTool({
                  taskId: mutation.taskId,
                  status: mutation.status,
                  ...(mutation.output === undefined ? {} : { output: mutation.output }),
                });
              }
            }),
          ).pipe(Effect.asVoid),
      });
    }
  });
  return { wireAcpRuntimeTerminalHandlers, adoptLateSessionSetup, wireAcpRuntimeHandlers };
};

export type AcpSessionRuntimeHandlers = ReturnType<typeof makeAcpSessionRuntimeHandlers>;
