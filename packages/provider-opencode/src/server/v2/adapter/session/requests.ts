import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { Form, Permission, Session } from "@opencode/client/effect";
import type {
  EngineUserInputQuestion,
  ExecutionNode,
  RuntimeRequest,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type { PendingRequest, ThreadState } from "../sessionState.ts";
import { ref } from "../fields.ts";
import { ACTIVE_CHECK_TIMEOUT } from "../constants.ts";
import { formGone, permissionGone, REQUEST_REPLY_TIMEOUT } from "../approvals.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionTurnItems } from "./turnItems.ts";

/** Pending requests: showing, settling and stopping permission requests and forms. */
export const makeOpenCode2SessionRequests = (
  ctx: OpenCode2SessionInput
    & OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionTurnItems,
) => {
  const {
    clientCell,
    driver,
    emit,
    idAllocator,
    input,
    markUnsettled,
    ordinalOf,
    pending,
    requestTurn,
    sessionCell,
    setSessionStatus,
  } = ctx;
  const forgetRequest = Effect.fnUntraced(function* (entry: PendingRequest) {
    if (!pending.delete(entry.request.id)) return false;
    if (pending.size === 0 && sessionCell.value.status === "waiting") {
      yield* setSessionStatus("running", null);
    }
    return true;
  });

  // The orchestrator already recorded engine-owned answers; only forget them here.
  const settleRequest = Effect.fnUntraced(function* (
    entry: PendingRequest,
    status: "resolved" | "cancelled",
  ) {
    if (!(yield* forgetRequest(entry)) || entry.answering) return;
    const now = yield* DateTime.now;
    const itemStatus = status === "resolved" ? "completed" : "cancelled";
    yield* emit({
      type: "runtime_request.updated",
      driver,
      threadId: entry.turn.input.threadId,
      runtimeRequest: { ...entry.request, status, resolvedAt: now },
    });
    yield* emit({
      type: "node.updated",
      driver,
      node: { ...entry.node, status: itemStatus, completedAt: now },
    });
    yield* emit({
      type: "turn_item.updated",
      driver,
      turnItem: { ...entry.item, status: itemStatus, completedAt: now, updatedAt: now },
    });
  });

  const stopStaleRequest = (
    sessionId: string,
    native: { readonly type: "permission" | "form"; readonly id: string },
  ): Effect.Effect<void> =>
    native.type === "permission"
      ? clientCell.value.permission
          .reply({
            sessionID: Session.ID.make(sessionId),
            requestID: Permission.ID.make(native.id),
            decision: "reject",
          })
          .pipe(
            Effect.catchTags(permissionGone),
            Effect.timeout(REQUEST_REPLY_TIMEOUT),
            Effect.ignore({ log: true }),
          )
      : clientCell.value.session.form
          .cancel({ sessionID: sessionId, formID: Form.ID.make(native.id) })
          .pipe(
            Effect.catchTags(formGone),
            Effect.timeout(REQUEST_REPLY_TIMEOUT),
            Effect.ignore({ log: true }),
          );

  // The engine expired pre-load requests and no longer shows them; stop them so OpenCode cannot wait forever.
  const stopLeftoverRequests = Effect.fnUntraced(function* (state: ThreadState) {
    const sessionID = Session.ID.make(state.sessionId);
    const listed = yield* Effect.all([
      clientCell.value.permission.list({ sessionID }),
      clientCell.value.session.form.list({ sessionID }),
    ]).pipe(Effect.timeout(ACTIVE_CHECK_TIMEOUT), Effect.option);
    if (listed._tag === "None") {
      return yield* Effect.logWarning("Could not list an OpenCode session's open requests.");
    }
    const [permissions, forms] = listed.value;
    if (permissions.length === 0 && forms.length === 0) return;
    markUnsettled(state);
    for (const request of permissions) {
      yield* stopStaleRequest(state.sessionId, { type: "permission", id: request.id });
    }
    for (const form of forms) {
      yield* stopStaleRequest(state.sessionId, { type: "form", id: form.id });
    }
  });

  const showRequest = Effect.fnUntraced(function* (
    sessionId: string,
    native: PendingRequest["native"],
    body:
      | {
          readonly type: "approval_request";
          readonly requestKind: Extract<
            TurnItem,
            { type: "approval_request" }
          >["requestKind"];
          readonly prompt: string;
          readonly options: Extract<
            TurnItem,
            { type: "approval_request" }
          >["options"];
        }
      | {
          readonly type: "user_input_request";
          readonly questions: ReadonlyArray<EngineUserInputQuestion>;
        },
  ) {
    const target = requestTurn(sessionId);
    if (target === undefined) return;
    const { state, turn } = target;
    if ([...pending.values()].some((entry) => entry.native.id === native.id)) return;
    const now = yield* DateTime.now;
    const requestId = yield* idAllocator.allocate.runtimeRequest({
      driver,
      providerTurnId: turn.providerTurn.id,
      nativeRequestId: native.id,
    });
    const nodeId = idAllocator.derive.approvalNode({ requestId });
    const request: RuntimeRequest = {
      id: requestId,
      nodeId,
      providerTurnId: turn.providerTurn.id,
      nativeRequestRef: ref(native.id),
      kind: body.type === "approval_request" ? body.requestKind : "user_input",
      status: "pending",
      responseCapability: { type: "live", providerSessionId: input.providerSessionId },
      createdAt: now,
      resolvedAt: null,
    };
    const node: ExecutionNode = {
      id: nodeId,
      threadId: turn.input.threadId,
      runId: turn.input.runId,
      parentNodeId: turn.input.rootNodeId,
      rootNodeId: turn.input.rootNodeId,
      kind: body.type,
      status: "waiting",
      countsForRun: false,
      providerThreadId: state.providerThread.id,
      providerTurnId: turn.providerTurn.id,
      nativeItemRef: ref(native.id),
      runtimeRequestId: requestId,
      checkpointScopeId: null,
      startedAt: now,
      completedAt: null,
    };
    const base = {
      id: idAllocator.derive.approvalTurnItem({ requestId }),
      threadId: turn.input.threadId,
      runId: turn.input.runId,
      nodeId,
      providerThreadId: state.providerThread.id,
      providerTurnId: turn.providerTurn.id,
      nativeItemRef: ref(native.id),
      parentItemId: null,
      ordinal: ordinalOf(turn, native.id),
      status: "waiting" as const,
      startedAt: now,
      completedAt: null,
      updatedAt: now,
    };
    const item: TurnItem =
      body.type === "approval_request"
        ? {
            ...base,
            title: native.type === "permission" ? native.action : null,
            type: "approval_request",
            requestId,
            requestKind: body.requestKind,
            prompt: body.prompt,
            ...(body.options === undefined ? {} : { options: body.options }),
          }
        : {
            ...base,
            title: "User input",
            type: "user_input_request",
            requestId,
            questions: body.questions,
          };
    pending.set(requestId, {
      request,
      item,
      node,
      state,
      turn,
      sessionId,
      answering: false,
      native,
    });
    yield* emit({ type: "node.updated", driver, node });
    yield* emit({ type: "turn_item.updated", driver, turnItem: item });
    // A response can commit as soon as the actionable request is published.
    yield* emit({
      type: "runtime_request.updated",
      driver,
      threadId: turn.input.threadId,
      runtimeRequest: request,
    });
    yield* setSessionStatus("waiting", null);
  });
  return { forgetRequest, settleRequest, stopStaleRequest, stopLeftoverRequests, showRequest };
};

export type OpenCode2SessionRequests = ReturnType<typeof makeOpenCode2SessionRequests>;
