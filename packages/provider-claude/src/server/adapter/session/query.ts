import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { claudeTaskOutputRoot } from "../ClaudeTaskOutputTail.ts";
import {
  claudeLedgerDelta,
  claudeModelLedger,
  claudeReportedContextWindows,
} from "../../ClaudeTurnTokenUsage.ts";
import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { isSubagentAppThread } from "@mp-lb/simplcode-contracts";
import { claudeProgramWasReplaced } from "../../ClaudeExecutable.ts";
import {
  compileClaudeModelSelection,
  type CompiledClaudeModelSelection,
} from "../../claudeModelOptions.ts";
import { CLAUDE_CODE_PRESET_TOOLS, type ClaudeQueryStreamExit } from "../queryTypes.ts";
import { sandboxPolicyKindForClaudeRuntimePolicy } from "../runtimePolicy.ts";
import { claudeSdkLaunchArgSettings } from "../settingsFiles.ts";
import {
  ClaudeBackgroundWorkBlocksQueryReplacementError,
  isClaudeConversationNotFound,
} from "../errors.ts";
import {
  canApplyClaudeSelectionLive,
  claudeLiveSelectionFlagSettings,
  claudeQueryEnvironment,
  makeClaudeQueryOptions,
} from "../queryOptions.ts";
import { getNativeConversationHeadId } from "../threads.ts";
import type { ClaudeLiveQueryContext } from "../sessionState.ts";
import { isClaudeProviderContinuationTurn } from "../turnRouting.ts";
import { claudeEffectiveQueryPolicyKey, claudeMcpQueryOverrides } from "../mcp.ts";
import { readClaudeAppendSystemPromptFile, readClaudeLaunchArgSettings } from "../launchArgs.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";
import type { ClaudeSessionQueryPolicy } from "./queryPolicy.ts";
import type { ClaudeSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { ClaudeSessionSubagents } from "./subagents.ts";
import type { ClaudeSessionTranscripts } from "./transcripts.ts";
import type { ClaudeSessionTurns } from "./turns.ts";
import type { ClaudeSessionWakes } from "./wakes.ts";
import type { ClaudeSessionRouting } from "./routing.ts";
import type { ClaudeSessionApprovals } from "./approvals.ts";

/** Opening a thread's SDK query and applying selection changes to it. */
export const makeClaudeSessionQuery = (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionEvents
    & ClaudeSessionQueryPolicy
    & ClaudeSessionBackgroundTasks
    & ClaudeSessionSubagents
    & ClaudeSessionTranscripts
    & ClaudeSessionTurns
    & ClaudeSessionWakes
    & ClaudeSessionRouting
    & ClaudeSessionApprovals,
) => {
  const {
    activeTurn,
    adapterOptions,
    announceAutoFallback,
    announcedMcpSignIns,
    appliedSessionTitles,
    attachmentsDir,
    canUseTool,
    clearWakeStateForNativeThread,
    clearedNativeSessions,
    endSubagentCallsOfClosedQuery,
    endSubagentsOfReplacedQuery,
    fileSystem,
    finalizeActiveTurnAfterQueryExit,
    goalsByNativeThread,
    handleSdkMessage,
    holdsBufferedWake,
    hostPlatform,
    input,
    liveProcessMissedTranscriptMessages,
    liveProcessRunsBackgroundWork,
    mcpSessions,
    mcpSignInKey,
    missingNativeThreads,
    modelCatalogCell,
    onElicitation,
    onUserDialog,
    openedNativeThreads,
    path,
    promptSuggestionsEnabled,
    queryContext,
    queryPolicyForTurn,
    queryRunner,
    readProgram,
    releaseHeldRootFrames,
    reportStartupPhase,
    reportedContextWindows,
    resetBackgroundTaskStateForNativeThreadProcess,
    resolveSubagentPromptCacheTtl,
    resolveToolSearchOverride,
    resultLedgerUsage,
    resultsReportingNewContextWindow,
    routeModelCatalog,
    runPromise,
    scheduledWakeupsByNativeThread,
    sdkMessageLock,
    sessionScope,
    sessionSubagentsByTaskId,
    wakeBuffers,
  } = ctx;
  const routedCatalogFor = (live: ClaudeLiveQueryContext) =>
    routeModelCatalog(modelCatalogCell.value, live.settingsCwd, live.launchArgSettings);
  const applySelectionLive = Effect.fnUntraced(function* (
    live: ClaudeLiveQueryContext,
    selection: CompiledClaudeModelSelection,
  ) {
    // Preserve launcher-selected models unless the model changed or a failed update left it unknown.
    yield* (
      live.selection.queryIdentity === "" ||
      live.selection.apiModelId !== selection.apiModelId
        ? live.query.setModel(selection.apiModelId)
        : Effect.void
    ).pipe(
      Effect.andThen(
        live.query.applyFlagSettings(claudeLiveSelectionFlagSettings(selection)),
      ),
      Effect.tapError(() =>
        Effect.sync(() => {
          live.selection = { ...live.selection, queryIdentity: "" };
        }),
      ),
    );
    live.selection = selection;
  });
  const openQuery = Effect.fnUntraced(function* (
    turnInput: ProviderAdapter.ProviderAdapterV2TurnInput,
    nativeThreadId: string,
    queryPolicy: Effect.Success<ReturnType<typeof queryPolicyForTurn>>,
  ) {
    const mcpSession = yield* mcpSessions.read(turnInput.threadId);
    // Claude Code defers its goal Stop hook only for its own background tasks, so a goal
    // re-prompts in a loop while work Simplcode runs that will wake this thread is still running.
    const onStop: HookCallback = () =>
      runPromise(
        Effect.gen(function* () {
          if (goalsByNativeThread.get(nativeThreadId)?.status !== "active") return {};
          const pendingWake = (yield* mcpSessions.read(turnInput.threadId))?.hasPendingWake;
          return pendingWake !== undefined && (yield* pendingWake) ? { continue: false } : {};
        }),
      );
    const mcpOverrides = claudeMcpQueryOverrides({
      mcpSession,
      readOnlySandbox:
        sandboxPolicyKindForClaudeRuntimePolicy(turnInput.runtimePolicy) === "readOnly",
      ...(queryPolicy.allowedTools === undefined
        ? {}
        : { allowedTools: queryPolicy.allowedTools }),
    });
    const queryPolicyKey = claudeEffectiveQueryPolicyKey(
      queryPolicy,
      mcpOverrides,
      turnInput.runtimePolicy.workspace,
    );
    const resumeSessionAt = yield* getNativeConversationHeadId(turnInput.providerThread);
    const existing = yield* Ref.get(queryContext);
    // Continuations drain existing output without prompting; retain the live process regardless of selection.
    if (
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      !existing.stopping &&
      isClaudeProviderContinuationTurn(turnInput)
    ) {
      return existing;
    }
    let replaceStaleProcess = false;
    if (
      !turnInput.resume &&
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      existing.queryPolicyKey === queryPolicyKey &&
      !existing.stopping &&
      // A pinned head already decides where a fresh process resumes.
      resumeSessionAt === undefined
    ) {
      // Decided before the transcript read: with no pending wakeup then, none can fire during it.
      const keepsWork =
        (yield* liveProcessRunsBackgroundWork(existing)) ||
        scheduledWakeupsByNativeThread.has(nativeThreadId) ||
        (yield* holdsBufferedWake(
          nativeThreadId,
          (yield* Ref.get(wakeBuffers)).get(nativeThreadId)?.messages ?? [],
        ));
      if (yield* liveProcessMissedTranscriptMessages(existing)) {
        if (keepsWork) {
          yield* Effect.logWarning(
            "orchestration-v2.claude-stale-process-kept-for-background-work",
            { threadId: turnInput.threadId, nativeThreadId },
          );
        } else {
          replaceStaleProcess = true;
        }
      }
    }
    const reuseLaunchSettings =
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      existing.queryPolicyKey === queryPolicyKey &&
      !existing.stopping;
    const readLaunchSettings = readClaudeLaunchArgSettings({
      settings: adapterOptions.settings,
      cwd: turnInput.runtimePolicy.cwd,
      fileSystem,
      path,
    });
    let launchArgSettings = reuseLaunchSettings
      ? existing.launchArgSettings
      : yield* readLaunchSettings;
    let catalog = yield* routeModelCatalog(
      modelCatalogCell.value,
      turnInput.runtimePolicy.cwd,
      launchArgSettings,
    );
    let compiledSelection = compileClaudeModelSelection(turnInput.modelSelection, catalog);
    // Once an update replaces the running CLI, a model other than the one
    // it started with moves to the new CLI unless background work is active.
    const startsUpdatedProgram =
      !turnInput.resume &&
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      existing.queryPolicyKey === queryPolicyKey &&
      !existing.stopping &&
      existing.startedWithApiModelId !== compiledSelection.apiModelId &&
      claudeProgramWasReplaced(existing.program, yield* readProgram) &&
      !(yield* liveProcessRunsBackgroundWork(existing));
    if (
      !startsUpdatedProgram &&
      !turnInput.resume &&
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      existing.queryPolicyKey === queryPolicyKey &&
      !existing.stopping &&
      !replaceStaleProcess &&
      existing.selection.queryIdentity !== compiledSelection.queryIdentity &&
      canApplyClaudeSelectionLive(existing.selection, compiledSelection) &&
      (existing.selection.apiModelId === compiledSelection.apiModelId ||
        existing.openedPermissionMode === queryPolicy.permissionMode)
    ) {
      yield* applySelectionLive(existing, compiledSelection);
    }
    if (
      !startsUpdatedProgram &&
      !turnInput.resume &&
      existing !== null &&
      existing.nativeThreadId === nativeThreadId &&
      existing.queryPolicyKey === queryPolicyKey &&
      !existing.stopping &&
      !replaceStaleProcess &&
      existing.selection.queryIdentity === compiledSelection.queryIdentity
    ) {
      return existing;
    }

    // Replacing this thread's process kills its background work, even with a new native identity.
    if (
      existing !== null &&
      (existing.nativeThreadId === nativeThreadId ||
        existing.lastTurn?.input.threadId === turnInput.threadId) &&
      !existing.stopping &&
      (yield* liveProcessRunsBackgroundWork(existing))
    ) {
      return yield* new ClaudeBackgroundWorkBlocksQueryReplacementError();
    }

    if (reuseLaunchSettings) {
      launchArgSettings = yield* readLaunchSettings;
      catalog = yield* routeModelCatalog(
        modelCatalogCell.value,
        turnInput.runtimePolicy.cwd,
        launchArgSettings,
      );
      compiledSelection = compileClaudeModelSelection(turnInput.modelSelection, catalog);
    }

    // Read before closing the live process so a bad path leaves it running.
    const [appendSystemPromptFileText, toolSearchOverride] = yield* Effect.all(
      [
        readClaudeAppendSystemPromptFile({
          settings: adapterOptions.settings,
          cwd: turnInput.runtimePolicy.cwd,
          fileSystem,
          path,
        }),
        resolveToolSearchOverride(turnInput.runtimePolicy.cwd, launchArgSettings),
      ],
      { concurrency: "unbounded" },
    );
    const closedExistingNativeThreadId = existing !== null ? existing.nativeThreadId : null;
    clearedNativeSessions.delete(nativeThreadId);
    if (existing !== null) {
      existing.stopping = true;
      yield* existing.query.close.pipe(Effect.ignore);
      if (existing.nativeThreadId !== nativeThreadId) {
        yield* clearWakeStateForNativeThread(existing.nativeThreadId);
        yield* resetBackgroundTaskStateForNativeThreadProcess(existing.nativeThreadId, {
          status: "idle",
        });
      }
    }

    const openedWithResume = (yield* Ref.get(openedNativeThreads)).has(nativeThreadId);
    // Idle release loses openedNativeThreads; persisted turns still require resume to avoid "already in use".
    const hasPersistedProviderTurn =
      turnInput.nativeThreadHasTurns ?? turnInput.providerTurnOrdinal > 1;
    const shouldResume =
      resumeSessionAt !== undefined || openedWithResume || hasPersistedProviderTurn;
    const queryOptions = makeClaudeQueryOptions({
      modelSelection: turnInput.modelSelection,
      modelCatalog: catalog,
      nativeThreadId,
      title: turnInput.appThread.title,
      resume: shouldResume,
      ...(resumeSessionAt === undefined ? {} : { resumeSessionAt }),
      cwd: turnInput.runtimePolicy.cwd,
      ...(turnInput.runtimePolicy.workspace === undefined
        ? {}
        : { workspace: turnInput.runtimePolicy.workspace }),
      attachmentsDir,
      settings: adapterOptions.settings,
      // Delegated threads have no one typing, so they never ask for suggestions.
      promptSuggestions:
        !isSubagentAppThread(turnInput.appThread) && (yield* promptSuggestionsEnabled),
      ...(launchArgSettings === undefined
        ? {}
        : { sdkSettings: claudeSdkLaunchArgSettings(launchArgSettings) }),
      environment: claudeQueryEnvironment(
        adapterOptions.environment,
        turnInput.appThread,
        turnInput.appThread.lineage.relationshipToParent === "subagent"
          ? yield* resolveSubagentPromptCacheTtl(turnInput.runtimePolicy.cwd)
          : undefined,
        shouldResume,
      ),
      tools: queryPolicy.tools ?? CLAUDE_CODE_PRESET_TOOLS,
      ...(mcpOverrides.allowedTools === undefined
        ? {}
        : { allowedTools: mcpOverrides.allowedTools }),
      ...(mcpOverrides.mcpServers === undefined
        ? {}
        : { mcpServers: mcpOverrides.mcpServers }),
      permissionMode: queryPolicy.permissionMode,
      ...(queryPolicy.allowDangerouslySkipPermissions === undefined
        ? {}
        : {
            allowDangerouslySkipPermissions: queryPolicy.allowDangerouslySkipPermissions,
          }),
      canUseTool,
      onUserDialog,
      onElicitation,
      onStop,
      supportedDialogKinds: ["resume_return"],
      ...(appendSystemPromptFileText === undefined ? {} : { appendSystemPromptFileText }),
      ...(toolSearchOverride === undefined ? {} : { toolSearchOverride }),
    });
    const resolvedTurnCwd = yield* fileSystem
      .realPath(turnInput.runtimePolicy.cwd ?? ".")
      .pipe(Effect.orElseSucceed(() => turnInput.runtimePolicy.cwd));
    // Read right before opening so an update during startup counts too.
    const openQueryRuntime = readProgram.pipe(
      Effect.flatMap((program) =>
        queryRunner
          .open({
            threadId: turnInput.threadId,
            providerSessionId: input.providerSessionId,
            options: queryOptions,
            ...(turnInput.resume ? { resume: true } : {}),
          })
          .pipe(
            Effect.map((querySession) => ({ program, querySession })),
            Effect.ensuring(Effect.suspend(() => reportStartupPhase(undefined))),
          ),
      ),
    );
    // The SDK spawns the CLI when a query opens, so only the open waits for a provider update.
    const { program, querySession } = yield* (
      adapterOptions.installationGate === undefined
        ? openQueryRuntime
        : adapterOptions.installationGate.execute(adapterOptions.instanceId, openQueryRuntime)
    ).pipe(
      Effect.onError(() =>
        closedExistingNativeThreadId === nativeThreadId
          ? Effect.gen(function* () {
              yield* clearWakeStateForNativeThread(nativeThreadId);
              yield* resetBackgroundTaskStateForNativeThreadProcess(nativeThreadId, {
                status: "idle",
              });
            })
          : Effect.void,
      ),
    );
    // Mark only successful opens; retries must not resume sessions that failed to create.
    yield* Ref.update(openedNativeThreads, (current) => {
      if (current.has(nativeThreadId)) {
        return current;
      }
      const updated = new Set(current);
      updated.add(nativeThreadId);
      return updated;
    });
    // A new session's spawn applied this turn's title. A resume keeps the session's stored
    // title, so the last applied one stays authoritative until a turn compares again.
    if (!shouldResume) {
      appliedSessionTitles.set(nativeThreadId, turnInput.appThread.title);
    }
    yield* resetBackgroundTaskStateForNativeThreadProcess(nativeThreadId, {
      status: "active",
    });
    const closed = yield* Deferred.make<void, never>();
    const context: ClaudeLiveQueryContext = {
      queryPolicy,
      nativeThreadId,
      settingsCwd: turnInput.runtimePolicy.cwd,
      launchArgSettings,
      query: querySession,
      queryPolicyKey,
      selection: compiledSelection,
      program,
      startedWithApiModelId: compiledSelection.apiModelId,
      closed,
      lastTurn: null,
      promptEchoMode: "unknown",
      requestedPermissionMode: queryOptions.permissionMode,
      openedPermissionMode: queryOptions.permissionMode,
      receivedInit: false,
      checkMcpSignIns: false,
      capabilities: new Set(),
      claudeCodeVersion: undefined,
      permissionMode: queryOptions.permissionMode,
      stopping: false,
      exitCause: undefined,
      handedOffSubagents: new Set(),
      subagentsFromEarlierProcesses: new Set(
        [...(yield* Ref.get(sessionSubagentsByTaskId)).values()].filter(
          (subagent) => subagent.task.status === "running",
        ),
      ),
      modelLedger: new Map(),
      taskOutputRoot: claudeTaskOutputRoot(
        adapterOptions.environment,
        path,
        resolvedTurnCwd,
        hostPlatform,
      ),
      emittedMessageUuids: new Set(),
      transcriptPath: undefined,
    };
    // One step, so the replaced process cannot exit between the install and the handoff.
    yield* Ref.update(queryContext, (replaced) => {
      if (replaced !== null) {
        replaced.handedOffSubagents = new Set(
          [...context.subagentsFromEarlierProcesses].filter(
            (subagent) => !replaced.subagentsFromEarlierProcesses.has(subagent),
          ),
        );
      }
      return context;
    });
    yield* querySession.messages.pipe(
      Stream.runForEach((message) =>
        sdkMessageLock.withPermits(1)(
          Effect.suspend(() => {
            let firstInit = false;
            if (
              (message.type === "assistant" || message.type === "user") &&
              message.parent_tool_use_id === null &&
              message.uuid !== undefined
            ) {
              context.emittedMessageUuids.add(message.uuid);
            }
            if (
              message.type === "system" &&
              message.subtype === "init" &&
              !context.receivedInit
            ) {
              firstInit = true;
              context.openedPermissionMode =
                message.permissionMode ?? context.openedPermissionMode;
              context.receivedInit = true;
              context.capabilities = new Set(message.capabilities ?? []);
              context.claudeCodeVersion = message.claude_code_version;
            }
            if (message.type === "system" && message.subtype === "init") {
              for (const server of message.mcp_servers ?? []) {
                if (server.status === "connected") {
                  announcedMcpSignIns.delete(
                    mcpSignInKey(context.nativeThreadId, server.name),
                  );
                }
              }
              // Recorded frames from older CLIs can omit the list.
              context.checkMcpSignIns = (message.mcp_servers ?? []).some(
                (server) =>
                  (server.status === "pending" || server.status === "needs-auth") &&
                  // claude.ai connectors the user never connected need a sign-in too.
                  !server.name.startsWith("claude.ai "),
              );
            }
            if (
              message.type === "system" &&
              message.subtype === "init" &&
              message.session_id.length > 0 &&
              message.session_id !== context.nativeThreadId
            ) {
              clearedNativeSessions.set(context.nativeThreadId, message.session_id);
            }
            if (
              message.type === "system" &&
              (message.subtype === "init" || message.subtype === "status") &&
              message.permissionMode !== undefined
            ) {
              context.permissionMode = message.permissionMode;
            }
            if (message.type === "result") {
              const ledger = claudeModelLedger(message.modelUsage);
              const growth = claudeLedgerDelta(context.modelLedger, ledger);
              if (growth !== undefined) resultLedgerUsage.set(message, growth);
              // A ledger that went backwards cannot anchor the next turn's growth.
              context.modelLedger =
                growth === undefined && context.modelLedger !== undefined
                  ? undefined
                  : ledger;
              for (const [model, window] of claudeReportedContextWindows(
                message.modelUsage,
              )) {
                if (reportedContextWindows.get(model) === window) continue;
                reportedContextWindows.set(model, window);
                resultsReportingNewContextWindow.add(message);
              }
            }
            const isInit = message.type === "system" && message.subtype === "init";
            const handled = handleSdkMessage({ query: querySession, message }).pipe(
              Effect.andThen(
                isInit
                  ? Ref.get(activeTurn).pipe(
                      Effect.flatMap((turn) =>
                        turn === null ? Effect.void : announceAutoFallback(turn, context),
                      ),
                    )
                  : Effect.void,
              ),
            );
            const reportedCwd = turnInput.runtimePolicy.cwd;
            if (!firstInit || reportedCwd === null || !adapterOptions.onSessionInit) {
              return handled;
            }
            return adapterOptions.onSessionInit(reportedCwd).pipe(Effect.andThen(handled));
          }),
        ),
      ),
      Effect.exit,
      Effect.flatMap(
        Effect.fnUntraced(function* (exit: ClaudeQueryStreamExit) {
          if (exit._tag === "Failure") {
            context.exitCause = exit.cause;
            if (isClaudeConversationNotFound(exit.cause)) {
              missingNativeThreads.add(context.nativeThreadId);
            }
          }
          const heldContext = yield* Ref.get(activeTurn);
          if (
            (yield* Ref.get(queryContext))?.query === querySession &&
            heldContext !== null &&
            heldContext.heldRootFrames.length > 0
          ) {
            yield* releaseHeldRootFrames(heldContext);
          }
          const ownsLiveQuery = yield* Ref.modify(queryContext, (current) =>
            current?.query === querySession ? [true, null] : [false, current],
          );
          if (ownsLiveQuery) {
            yield* finalizeActiveTurnAfterQueryExit(
              context,
              exit._tag === "Failure" ? exit.cause : undefined,
            );
            yield* endSubagentCallsOfClosedQuery(
              context.nativeThreadId,
              context.stopping ? "interrupted" : "failed",
            );
          } else {
            yield* endSubagentsOfReplacedQuery(context);
          }
        }),
      ),
      Effect.ensuring(Deferred.succeed(closed, undefined)),
      Effect.forkIn(sessionScope),
    );
    return context;
  });
  return { routedCatalogFor, applySelectionLive, openQuery };
};

export type ClaudeSessionQuery = ReturnType<typeof makeClaudeSessionQuery>;
