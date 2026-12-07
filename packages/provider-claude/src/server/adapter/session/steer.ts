import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import { applyClaudePromptEffortPrefix } from "@mp-lb/simplkode-shared/model";
import { compileClaudeModelSelection } from "../../claudeModelOptions.ts";
import { canApplyClaudeSelectionLive } from "../queryOptions.ts";
import { BACKGROUND_MOVE_TIMEOUT_MS, CLAUDE_PROVIDER } from "../constants.ts";
import type { ClaudeLiveQueryContext } from "../sessionState.ts";
import {
  CLAUDE_ATTACHMENT_MAX_BYTES,
  CLAUDE_ATTACHMENT_MAX_PAGES,
  isClaudePromptUuid,
  makeClaudeAttachmentBudget,
  makeClaudeUserMessageWithAttachments,
  reserveClaudePdfBudget,
} from "../attachments.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionWakeReports } from "./wakeReports.ts";
import type { ClaudeSessionTurns } from "./turns.ts";
import type { ClaudeSessionQuery } from "./query.ts";

/** Steering a running turn with a new message. */
export const makeClaudeSessionSteer = (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionEvents
    & ClaudeSessionWakeReports
    & ClaudeSessionTurns
    & ClaudeSessionQuery,
) => {
  const {
    activeTurn,
    adapterOptions,
    applySelectionLive,
    backgroundMovesByToolUseId,
    backgroundedSubagentTaskIds,
    emitSteerStatus,
    fileSystem,
    isNestedSubagentTask,
    loadModelCatalog,
    modelCatalogCell,
    path,
    pdfBudgets,
    persistAttachmentBudget,
    queryContext,
    random,
    routedCatalogFor,
    sessionScope,
    sessionSubagentsByTaskId,
    spawner,
    steeredTurns,
    userInvocableSkills,
  } = ctx;
  // Move subagents to the background so a steer reaches Claude without waiting for them to finish.
  const backgroundForegroundSubagents = Effect.fnUntraced(function* (
    live: ClaudeLiveQueryContext,
    deadline: number,
  ) {
    const foreground: Array<{
      readonly taskId: string;
      readonly toolUseId: string;
    }> = [];
    for (const [taskId, subagent] of yield* Ref.get(sessionSubagentsByTaskId)) {
      const toolUseId = subagent.runToolUseId;
      if (
        toolUseId === null ||
        subagent.task.status !== "running" ||
        subagent.task.parentNodeId !== subagent.rootNodeId ||
        live.subagentsFromEarlierProcesses.has(subagent) ||
        (yield* isNestedSubagentTask(taskId))
      ) {
        continue;
      }
      foreground.push({ taskId, toolUseId });
    }
    for (const [toolUseId, move] of backgroundMovesByToolUseId) {
      if (move.pollUnsafe() !== undefined) backgroundMovesByToolUseId.delete(toolUseId);
    }
    const moves: Array<Fiber.Fiber<void>> = [];
    for (const { taskId, toolUseId } of foreground) {
      const inFlight = backgroundMovesByToolUseId.get(toolUseId);
      if (inFlight !== undefined) {
        moves.push(inFlight);
        continue;
      }
      const move = yield* live.query.backgroundTasks(toolUseId).pipe(
        Effect.flatMap((moved) =>
          moved
            ? Ref.get(sessionSubagentsByTaskId).pipe(
                Effect.flatMap((registry) =>
                  registry.get(taskId)?.task.status === "running" &&
                  registry.get(taskId)?.runToolUseId === toolUseId
                    ? Ref.update(backgroundedSubagentTaskIds, (current) =>
                        new Set(current).add(taskId),
                      )
                    : Effect.void,
                ),
              )
            : Effect.void,
        ),
        Effect.catch((cause) =>
          Effect.logWarning("provider.claude-steer-background-subagent-failed", {
            taskId,
            toolUseId,
            cause,
          }),
        ),
        Effect.forkIn(sessionScope),
      );
      backgroundMovesByToolUseId.set(toolUseId, move);
      moves.push(move);
    }
    const remaining = deadline - (yield* Clock.currentTimeMillis);
    yield* Fiber.joinAll(moves).pipe(Effect.timeoutOption(Math.max(0, remaining)));
  });
  const steerTurn = Effect.fn("ClaudeAdapter.steerTurn")(
    function* (turnInput: ProviderAdapter.ProviderAdapterSteerInput) {
      modelCatalogCell.value = yield* loadModelCatalog;
      // Measured from the request, not from when the moves are forked:
      // building the message and the moves can take clock time a timer
      // started later would not count, and the steer would wait past it.
      const backgroundDeadline =
        (yield* Clock.currentTimeMillis) + BACKGROUND_MOVE_TIMEOUT_MS;
      const existing = yield* Ref.get(queryContext);
      if (existing === null) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: `Claude provider thread ${turnInput.providerThread.id} has no live query.`,
        });
      }
      const currentTurn = yield* Ref.get(activeTurn);
      if (currentTurn?.providerTurnId !== turnInput.providerTurnId) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: `Claude provider turn ${turnInput.providerTurnId} is not the active turn.`,
        });
      }
      // Claude echoes this uuid once it accepts the steer.
      const steerUuid = yield* random.uuidV4().pipe(
        Effect.filterOrFail(isClaudePromptUuid),
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterProtocolError({
              driver: CLAUDE_PROVIDER,
              detail: "Failed to allocate a Claude prompt uuid.",
              payload: cause,
            }),
        ),
      );
      const pdfReservation = yield* reserveClaudePdfBudget(
        pdfBudgets.get(existing.nativeThreadId) ??
          makeClaudeAttachmentBudget({
            pagesUsed: CLAUDE_ATTACHMENT_MAX_PAGES,
            bytesUsed: CLAUDE_ATTACHMENT_MAX_BYTES,
          }),
        persistAttachmentBudget(existing.nativeThreadId),
      );
      // A selection sent with the steer applies to the running turn when the live process can switch to it.
      const steerSelection =
        turnInput.modelSelection === undefined
          ? undefined
          : compileClaudeModelSelection(
              turnInput.modelSelection,
              yield* routedCatalogFor(existing),
            );
      const liveSteerSelection =
        steerSelection !== undefined &&
        existing.selection.queryIdentity !== steerSelection.queryIdentity &&
        canApplyClaudeSelectionLive(existing.selection, steerSelection) &&
        (existing.selection.apiModelId === steerSelection.apiModelId ||
          existing.openedPermissionMode === currentTurn.queryPolicy.permissionMode)
          ? steerSelection
          : undefined;
      const steerMessage = yield* makeClaudeUserMessageWithAttachments({
        text: applyClaudePromptEffortPrefix(
          turnInput.message.text,
          (
            liveSteerSelection ??
            compileClaudeModelSelection(currentTurn.input.modelSelection, modelCatalogCell.value)
          ).promptEffort,
        ),
        attachments: turnInput.message.attachments,
        // "now" makes Claude Code cancel the tool calls in flight and report them as a user refusal.
        priority: "next",
        uuid: steerUuid,
        resolveAttachmentPath: adapterOptions.resolveAttachmentPath,
        resolveExtractedTextPath: adapterOptions.resolveExtractedTextPath,
        fileSystem,
        pdfReservation,
        skills: yield* userInvocableSkills(
          currentTurn.input.runtimePolicy.cwd,
          currentTurn.input.runtimePolicy.workspace?.extraRoots,
        ),
      }).pipe(
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        Effect.provideService(Path.Path, path),
      );
      const userMessage = steerMessage;
      // `offer` may call this twice.
      let offerCommitted = false;
      const commitOffer = () => {
        if (offerCommitted) return;
        offerCommitted = true;
        pdfReservation.commit();
      };
      yield* backgroundForegroundSubagents(existing, backgroundDeadline);
      if (liveSteerSelection !== undefined) {
        yield* applySelectionLive(existing, liveSteerSelection);
      }
      // The turn can end while the moves or the selection change are answered.
      // A steer offered then would start a new turn the orchestrator never
      // asked for, so the steer fails and the orchestrator starts the follow-up turn.
      if (
        (yield* Ref.get(activeTurn))?.providerTurnId !== turnInput.providerTurnId ||
        (yield* Ref.get(queryContext)) !== existing ||
        // No yield between this check and the set below.
        currentTurn.steersClosed
      ) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: `Claude provider turn ${turnInput.providerTurnId} ended before the steer was sent.`,
        });
      }
      // Register before offering: Claude can start the steer and end the turn before offer returns.
      const messageId = turnInput.message.messageId;
      currentTurn.steerUuids.add(steerUuid);
      currentTurn.pendingSteers.set(steerUuid, {
        messageId,
        text: turnInput.message.text,
        liveQuery: existing,
        pdfReservation,
      });
      yield* Ref.update(steeredTurns, (current) => {
        const next = new Set(current);
        next.add(turnInput.providerTurnId);
        return next;
      });
      yield* emitSteerStatus(currentTurn, messageId, "pending");
      yield* Effect.uninterruptibleMask((restore) =>
        restore(existing.query.offer(userMessage, commitOffer)).pipe(
          Effect.tap(() => Effect.sync(commitOffer)),
        ),
      ).pipe(
        Effect.onError(() =>
          currentTurn.pendingSteers.delete(steerUuid)
            ? emitSteerStatus(currentTurn, messageId, "completed")
            : Effect.void,
        ),
      );
    },
    (effect, turnInput) =>
      effect.pipe(
        Effect.scoped,
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterSteerRunError({
              driver: CLAUDE_PROVIDER,
              providerThreadId: turnInput.providerThread.id,
              providerTurnId: turnInput.providerTurnId,
              cause,
            }),
        ),
      ),
  );
  return { backgroundForegroundSubagents, steerTurn };
};

export type ClaudeSessionSteer = ReturnType<typeof makeClaudeSessionSteer>;
