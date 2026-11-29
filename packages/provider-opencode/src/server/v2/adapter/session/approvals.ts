import * as Effect from "effect/Effect";
import { type Permission, Session } from "@opencode/client/effect";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import { openCodePermissionRequestKind } from "../../../adapter.ts";
import type { NativeForm, ThreadState } from "../sessionState.ts";
import { deliver, formQuestions, sessionGrantLabel } from "../approvals.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";
import type { OpenCode2SessionRequests } from "./requests.ts";
import type { OpenCode2SessionFinishTurn } from "./finishTurn.ts";

/**
 * Approvals and questions: the permission requests and forms OpenCode asks, and abandoning
 * them.
 */
export const makeOpenCode2SessionApprovals = (
  ctx: OpenCode2SessionState
    & OpenCode2SessionThreads
    & OpenCode2SessionRequests
    & OpenCode2SessionFinishTurn,
) => {
  const {
    clientCell,
    finishTurn,
    markUnsettled,
    ownerOf,
    requestTurn,
    showRequest,
    stopStaleRequest,
    strays,
    threads,
  } = ctx;
  // OpenCode waits forever on unanswered requests; stop that run and keep its end from settling the next.
  const abandonRequest = Effect.fnUntraced(function* (state: ThreadState, reason: string) {
    yield* Effect.logWarning("Could not answer an OpenCode request; ending its turn.", {
      reason,
    });
    if (state.active === undefined) return;
    markUnsettled(state);
    yield* finishTurn(state, {
      status: "failed",
      failure: makeProviderFailure({
        message: "OpenCode is waiting on a request Simplcode couldn't answer.",
        class: "provider_error",
      }),
    });
    yield* clientCell.value.session
      .interrupt({ sessionID: Session.ID.make(state.sessionId) })
      .pipe(Effect.timeout("2 seconds"), Effect.ignore({ log: true }));
  });

  const onPermissionAsked = Effect.fnUntraced(function* (data: Permission.Request) {
    const turn = threads.get(data.sessionID)?.active;
    const toolName =
      data.source === undefined ? undefined : turn?.tools.get(data.source.id)?.name;
    const save = data.save ?? [];
    yield* showRequest(
      data.sessionID,
      { type: "permission", id: data.id, action: data.action, resources: data.resources, save },
      {
        type: "approval_request",
        requestKind: openCodePermissionRequestKind(data.action, toolName),
        prompt: data.resources.length === 0 ? data.action : data.resources.join("\n"),
        options: [
          { decision: "cancel", label: "Cancel" },
          { decision: "decline", label: "Decline" },
          ...(save.length > 0
            ? [
                {
                  decision: "acceptForSession" as const,
                  label: sessionGrantLabel(data.action, save),
                },
              ]
            : []),
          { decision: "accept", label: "Approve" },
        ],
      },
    );
  });

  const onFormCreated = Effect.fnUntraced(function* (form: NativeForm) {
    const target = requestTurn(form.sessionID);
    if (target === undefined) return;
    const { state } = target;
    const mapped = formQuestions(form);
    if ("questions" in mapped) {
      return yield* showRequest(
        form.sessionID,
        { type: "form", id: form.id, form },
        { type: "user_input_request", questions: mapped.questions },
      );
    }
    // Cancel reports user Stop; record failure here and skip that execution end.
    yield* Effect.logWarning("Declined an OpenCode form Simplcode cannot show.", {
      reason: mapped.unsupported,
    });
    const cancelled = yield* deliver(
      clientCell.value.session.form.cancel({ sessionID: form.sessionID, formID: form.id }),
    );
    // Cancel stops the asking child's session, not its parent; child sessions have no Stop end to skip.
    const asker = threads.get(form.sessionID) ?? state;
    if (!cancelled) return yield* abandonRequest(asker, "form cancel failed");
    if (asker.subagent === undefined) markUnsettled(asker);
    yield* finishTurn(asker, {
      status: "failed",
      failure: makeProviderFailure({
        message: `OpenCode asked for ${mapped.unsupported}, which Simplcode can't show. The question was declined.`,
        class: "provider_error",
      }),
    });
  });

  const onAsked = Effect.fnUntraced(function* (
    asked:
      | { readonly type: "permission"; readonly request: Permission.Request }
      | { readonly type: "form"; readonly form: NativeForm },
  ) {
    const asking = asked.type === "permission" ? asked.request.sessionID : asked.form.sessionID;
    if (strays.has(asking)) {
      return yield* stopStaleRequest(
        asking,
        asked.type === "permission"
          ? { type: "permission", id: asked.request.id }
          : { type: "form", id: asked.form.id },
      );
    }
    const state = ownerOf(asking);
    if (state === undefined) return;
    const target = requestTurn(asking);
    if (target !== undefined && !target.turn.awaitingStart) {
      if (asked.type === "permission") return yield* onPermissionAsked(asked.request);
      return yield* onFormCreated(asked.form);
    }
    if (state.unsettled || state.active?.awaitingStart === true) {
      yield* stopStaleRequest(
        asking,
        asked.type === "permission"
          ? { type: "permission", id: asked.request.id }
          : { type: "form", id: asked.form.id },
      );
    }
  });
  return { abandonRequest, onPermissionAsked, onFormCreated, onAsked };
};

export type OpenCode2SessionApprovals = ReturnType<typeof makeOpenCode2SessionApprovals>;
