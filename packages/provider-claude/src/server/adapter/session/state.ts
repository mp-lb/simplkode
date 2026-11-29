import * as DateTime from "effect/DateTime";
import type * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import type * as Fiber from "effect/Fiber";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { WorkflowAgentMetadata } from "../workflowAgentAnswers.ts";
import type { WorkflowAgentTranscriptCursor } from "../workflowAgentTranscript.ts";
import type { ClaudeLedgerUsage } from "../../ClaudeTurnTokenUsage.ts";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type {
  OrchestrationV2PendingBackgroundTask,
  OrchestrationV2PlanArtifact,
  OrchestrationV2ProviderGoal,
  OrchestrationV2ProviderThread,
  OrchestrationV2ProviderTurn,
  OrchestrationV2Subagent,
  ProviderThreadId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import { claudeProgramReader } from "../../ClaudeExecutable.ts";
import type { BackgroundWorkReport } from "@mp-lb/simplcode-provider-core/server/notification";
import type { ClaudeAgentSdkQuerySession } from "../queryTypes.ts";
import { providerSession } from "../threads.ts";
import type {
  ActiveClaudeProviderRetry,
  ActiveClaudeSubagent,
  ActiveClaudeToolCall,
  ActiveClaudeTurnContext,
  ClaudeLiveQueryContext,
} from "../sessionState.ts";
import type { makeClaudeAttachmentBudget } from "../attachments.ts";
import type { ClaudeTaskList } from "../tasks.ts";
import type { PendingClaudeRuntimeRequest } from "../approvals.ts";
import type { PendingClaudeSubagentLaunch } from "../subagents.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";

/** The session's records: its turn, query and subagent state, task rosters, wake buffers and settings caches. */
export const makeClaudeSessionState = Effect.fnUntraced(function* (ctx: ClaudeSessionInput) {
  const { adapterOptions, input } = ctx;
  const promptSuggestionsEnabled = input.promptSuggestions ?? Effect.succeed(false);
  const sessionScope = yield* Effect.scope;
  const now = yield* DateTime.now;
  const session = providerSession({
    providerSessionId: input.providerSessionId,
    providerInstanceId: adapterOptions.instanceId,
    cwd: input.runtimePolicy.cwd,
    model: input.modelSelection.model,
    now,
  });
  const readProgram = yield* claudeProgramReader(
    adapterOptions.settings.binaryPath,
    adapterOptions.environment,
  );
  const events = yield* Queue.unbounded<ProviderAdapter.ProviderAdapterV2Event>();
  const activeTurn = yield* Ref.make<ActiveClaudeTurnContext | null>(null);
  const taskOutputTails = new Map<
    string,
    { readonly fiber: Fiber.Fiber<void>; readonly stop: Deferred.Deferred<void> }
  >();
  const sdkMessageLock = yield* Semaphore.make(1);
  // Members can finish after the launching turn; retain state to emit each transition once.
  const workflowMemberStates = yield* Ref.make(
    new Map<
      string,
      {
        readonly status: OrchestrationV2Subagent["status"];
        readonly attempt: number;
        readonly transcriptReadAttempts: number;
        readonly finalTranscriptRead: boolean;
        readonly agentId: string | undefined;
        readonly transcriptCursor: WorkflowAgentTranscriptCursor;
        readonly transcriptMetadata: WorkflowAgentMetadata;
        readonly nextItemOrdinal: number;
        readonly toolCalls: Map<string, ActiveClaudeToolCall>;
        readonly textShown: boolean;
        readonly turnEnded: boolean;
        readonly resultShown: boolean;
        readonly result: string | undefined;
        readonly label: string;
        readonly prompt: string;
        readonly model: string;
        readonly createdAt: DateTime.Utc;
        readonly startedAt: DateTime.Utc | null;
        readonly completedAt: DateTime.Utc | null;
      }
    >(),
  );
  const interruptedTurns = yield* Ref.make(new Set<OrchestrationV2ProviderTurn["id"]>());
  const steeredTurns = yield* Ref.make(new Set<OrchestrationV2ProviderTurn["id"]>());
  const queryContext = yield* Ref.make<ClaudeLiveQueryContext | null>(null);
  // Wake buffers replay result frames, so ledger growth is measured once on arrival.
  const resultLedgerUsage = new WeakMap<SDKMessage, ClaudeLedgerUsage>();
  const resultsReportingNewContextWindow = new WeakSet<SDKMessage>();
  const openedNativeThreads = yield* Ref.make(new Set<string>());
  // Sessions Claude Code reported gone on resume; resumeThread fails them into a fresh session.
  const missingNativeThreads = new Set<string>();
  const pdfBudgets = new Map<string, ReturnType<typeof makeClaudeAttachmentBudget>>();
  const latestPlanByKind = yield* Ref.make(new Map<string, OrchestrationV2PlanArtifact>());
  // Claude 5 task tools edit one list per native session, across turns.
  const taskListsByNativeThread = yield* Ref.make(
    new Map<string, ClaudeTaskList | undefined>(),
  );
  const providerRetries = yield* Ref.make(
    new Map<OrchestrationV2ProviderTurn["id"], ActiveClaudeProviderRetry>(),
  );
  const pendingRuntimeRequests = yield* Ref.make(
    new Map<string, PendingClaudeRuntimeRequest>(),
  );
  const mcpElicitationSessionGrants = yield* Ref.make(new Set<string>());
  // Background local_bash tasks can trigger wake turns on the query stream with no active provider turn.
  const lastTurnRouteByNativeThread = yield* Ref.make(
    new Map<
      string,
      { readonly threadId: ThreadId; readonly providerThreadId: ProviderThreadId }
    >(),
  );
  const pendingBackgroundTasksByNativeThread = yield* Ref.make(
    new Map<string, Map<string, OrchestrationV2PendingBackgroundTask>>(),
  );
  // Survives roster REPLACE levels, which rebuild every entry without the agent's mark.
  const awaitedBackgroundTasksByNativeThread = yield* Ref.make(
    new Map<string, Set<string>>(),
  );
  // Wake eligibility is separate from the Waiting roster. It survives empty
  // background_tasks_changed levels (SDK: empty level can precede task_notification) and
  // is consumed when the first idle notification is buffered/offered so duplicates cannot
  // re-buffer.
  const wakeEligibleBackgroundTasksByNativeThread = yield* Ref.make(
    new Map<string, Set<string>>(),
  );
  // Claude folds a notice into the running turn only between tool rounds; one that arrives
  // after the last round reaches the model in a wake turn Claude starts after `result`.
  // When that turn ends its tasks become wake-eligible again until a later turn carries them.
  const heldTurnNotificationsByNativeThread = new Map<
    string,
    {
      readonly turn: ActiveClaudeTurnContext;
      readonly tasks: Map<string, OrchestrationV2PendingBackgroundTask>;
    }
  >();
  const opaqueBackgroundTaskReplayTombstonesByNativeThread = yield* Ref.make(
    new Map<string, Set<string>>(),
  );
  const lastProviderThreadByNativeThread = yield* Ref.make(
    new Map<string, OrchestrationV2ProviderThread>(),
  );
  const goalsByNativeThread = new Map<string, OrchestrationV2ProviderGoal | null>();
  // The title T3 last applied to each native session, so a turn renames it only when the
  // thread title changed. A native `/rename` T3 never applied survives later turns.
  const appliedSessionTitles = new Map<string, string>();
  const goalCheckedTurns = new Set<string>();
  // Background subagents can finish after root settlement; retain their registry for wake evidence and hydration.
  const sessionSubagentsByTaskId = yield* Ref.make(new Map<string, ActiveClaudeSubagent>());
  const sessionSubagentTaskIdsByToolUseId = yield* Ref.make(new Map<string, string>());
  // Claude may never answer a background move; later steers must wait on the same request.
  const backgroundMovesByToolUseId = new Map<string, Fiber.Fiber<void>>();
  const subagentToolCalls = new Map<string, ActiveClaudeToolCall>();
  const pendingSubagentLaunchesByToolUseId = new Map<string, PendingClaudeSubagentLaunch>();
  const settledTurnByNativeThread = new Map<string, ActiveClaudeTurnContext>();
  const subagentStopOutcomes = new Map<
    string,
    Deferred.Deferred<ProviderAdapter.ProviderAdapterV2SubagentOutcome>
  >();
  // Claude reports a stopped workflow's members as failed; this is the only evidence it was Stop.
  const workflowStopRequestedAt = new Map<string, number>();
  // Buffered idle outcomes must not settle a resumed child again.
  const appliedSubagentOutcomes = new WeakSet<SDKMessage>();
  // A forked skill's frames arrive only after its task_notification; hold that until they are in.
  const forkedSkillToolUseIdsByTaskId = new Map<string, string>();
  const heldForkedSkillNotifications = new Map<string, SDKMessage>();
  // The stream withholds a fork's frames until it ends, so its transcript is shown while it runs.
  // Frames whose uuid the transcript already showed are skipped when they arrive.
  const forkedSkillTranscripts = new Map<
    string,
    {
      readonly fiber: Fiber.Fiber<void>;
      readonly shownUuids: Set<string>;
      readonly finish: Deferred.Deferred<void>;
    }
  >();
  // Subagent frames can precede the task_started that registers their owner.
  const pendingSubagentFramesByToolUseId = yield* Ref.make(
    new Map<string, ReadonlyArray<SDKMessage>>(),
  );
  // A gateway's relative reset counts from the result's arrival, not its replay.
  const bufferedResultArrivals = new WeakMap<SDKMessage, DateTime.Utc>();
  const wakeBuffers = yield* Ref.make(
    new Map<
      string,
      { readonly messages: ReadonlyArray<SDKMessage>; readonly detail: string | null }
    >(),
  );
  // Wake results lack task ids and can follow queued prompts; retain reports for one user turn.
  // Keep report stamps atomic with turn changes.
  const wakeReportsByNativeThread = yield* Ref.make<{
    readonly userTurns: ReadonlyMap<string, number>;
    readonly reports: ReadonlyMap<
      string,
      ReadonlyMap<string, { readonly report: BackgroundWorkReport; readonly turn: number }>
    >;
  }>({ userTurns: new Map(), reports: new Map() });
  const backgroundedSubagentTaskIds = yield* Ref.make<ReadonlySet<string>>(new Set());
  // Nested subagent completions notify their owner and never wake the root.
  const nestedSubagentTaskIds = yield* Ref.make<ReadonlySet<string>>(new Set());
  // Empty roster levels can precede notifications; retain tasks for wake attribution.
  const lastKnownOpaqueTasks = yield* Ref.make(
    new Map<string, OrchestrationV2PendingBackgroundTask>(),
  );
  // Roster entries carry only Claude's task id; the timeline item is keyed by the tool call.
  const toolUseIdsByTaskId = yield* Ref.make(new Map<string, string>());
  const claudeMonitors = yield* Ref.make<{
    readonly calls: ReadonlySet<string>;
    readonly tasks: ReadonlyMap<
      string,
      { readonly toolUseId: string; readonly nativeThreadId: string }
    >;
  }>({ calls: new Set(), tasks: new Map() });
  // ScheduleWakeup reports no background task: its tool result is the only sign that Claude
  // will start a turn by itself, and Claude keeps one pending wakeup per session. It stays
  // out of pendingBackgroundTasksByNativeThread because a wakeup must not refuse a model or
  // mode change; replacing the process cancels it, and that clears this record too.
  const scheduleWakeupCalls = new Set<string>();
  const scheduledWakeupsByNativeThread = new Map<string, number>();
  // Native threads whose current turn Claude started by itself inside the early-fire margin.
  const possibleEarlyWakeNativeThreads = new Set<string>();
  // Turn starts a due or nearly due ScheduleWakeup may have caused.
  const possibleScheduledWakeStarts = new WeakSet<SDKMessage>();
  // A Monitor event wakes Claude with a bare turn and no task_notification frame, so the
  // only evidence is a turn start while a Monitor runs that no ScheduleWakeup explains.
  const monitorEventWakeStarts = new WeakSet<SDKMessage>();
  // `end` is the offered wake's last frame once known: its result, or the last frame a user turn absorbed.
  // A retired latch belongs to a cancelled wake that has not ended; its root frames are dropped until it does.
  // Claude may never open an "unopened" one, so a later task's notification releases it instead.
  const requestedContinuations = yield* Ref.make(
    new Map<
      string,
      {
        readonly token: symbol;
        readonly end: SDKMessage | undefined;
        readonly retired: "unopened" | "opened" | null;
        // Offered as Monitor progress, which starts no delegated follow-up.
        readonly monitorEvent: boolean;
      }
    >(),
  );
  const absorbedWakes = yield* Ref.make(new Set<string>());
  // /clear moves a live process to a new native session; persist that one so a reopen resumes it.
  const clearedNativeSessions = new Map<string, string>();
  const runtimeContext = yield* Effect.context<never>();
  const runPromise = Effect.runPromiseWith(runtimeContext);
  // Only a process's first API request is startup; a reused process is already connected.
  const requestedQueries = new WeakSet<ClaudeAgentSdkQuerySession>();
  const connectingTurnCell: { value: ActiveClaudeTurnContext | undefined } = { value: undefined };
  return {
    promptSuggestionsEnabled,
    sessionScope,
    now,
    session,
    readProgram,
    events,
    activeTurn,
    taskOutputTails,
    sdkMessageLock,
    workflowMemberStates,
    interruptedTurns,
    steeredTurns,
    queryContext,
    resultLedgerUsage,
    resultsReportingNewContextWindow,
    openedNativeThreads,
    missingNativeThreads,
    pdfBudgets,
    latestPlanByKind,
    taskListsByNativeThread,
    providerRetries,
    pendingRuntimeRequests,
    mcpElicitationSessionGrants,
    lastTurnRouteByNativeThread,
    pendingBackgroundTasksByNativeThread,
    awaitedBackgroundTasksByNativeThread,
    wakeEligibleBackgroundTasksByNativeThread,
    heldTurnNotificationsByNativeThread,
    opaqueBackgroundTaskReplayTombstonesByNativeThread,
    lastProviderThreadByNativeThread,
    goalsByNativeThread,
    appliedSessionTitles,
    goalCheckedTurns,
    sessionSubagentsByTaskId,
    sessionSubagentTaskIdsByToolUseId,
    backgroundMovesByToolUseId,
    subagentToolCalls,
    pendingSubagentLaunchesByToolUseId,
    settledTurnByNativeThread,
    subagentStopOutcomes,
    workflowStopRequestedAt,
    appliedSubagentOutcomes,
    forkedSkillToolUseIdsByTaskId,
    heldForkedSkillNotifications,
    forkedSkillTranscripts,
    pendingSubagentFramesByToolUseId,
    bufferedResultArrivals,
    wakeBuffers,
    wakeReportsByNativeThread,
    backgroundedSubagentTaskIds,
    nestedSubagentTaskIds,
    lastKnownOpaqueTasks,
    toolUseIdsByTaskId,
    claudeMonitors,
    scheduleWakeupCalls,
    scheduledWakeupsByNativeThread,
    possibleEarlyWakeNativeThreads,
    possibleScheduledWakeStarts,
    monitorEventWakeStarts,
    requestedContinuations,
    absorbedWakes,
    clearedNativeSessions,
    runtimeContext,
    runPromise,
    requestedQueries,
    connectingTurnCell,
  };
});

export type ClaudeSessionState = Effect.Success<ReturnType<typeof makeClaudeSessionState>>;
