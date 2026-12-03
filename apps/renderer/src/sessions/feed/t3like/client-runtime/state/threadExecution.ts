import {
  latestRootProviderFailure,
  latestUnheldRun,
  threadErrorSummary,
  usageLimitRunPresentedAsLatest,
} from "@mp-lb/simplcode-shared/engineThreadError";
import {
  isWorkActive as isOrchestrationV2WorkActive,
  isProviderNativeSubagentThread,
  latestProviderTurnForAttempt,
  PROVIDER_DISPLAY_NAMES,
  type ProviderDriverKind,
  type ProviderInstanceId,
  type ProviderSession as OrchestrationV2ProviderSession,
  type ExecutionNode as OrchestrationV2ExecutionNode,
  type ThreadProjection as OrchestrationV2ThreadProjection,
  runWorkStartedAt as orchestrationV2RunWorkStartedAt,
  type RunId,
  type EngineNotificationSource as OrchestrationV2NotificationSource,
  type ThreadId,
} from "@mp-lb/simplcode-contracts";
import {
  backgroundWorkHoldsCompletion,
  derivePendingBackgroundWork,
} from "@mp-lb/simplcode-shared/enginePendingBackgroundWork";
import * as DateTime from "effect/DateTime";

import {
  type ThreadRunSummary,
  type ThreadStructure,
  type ThreadStructureRuntime,
} from "./models.ts";
import { msg } from "gt-i18n";

// Modified from T3 Code: only the run summaries the feed reads (the latest
// and activity runs, provider starting, runless subagent work, and the
// runtime summary's status, active run and activity start). A run summary has
// no assistant message id or plan ref, the runtime summary no error source,
// and background work no pull request watches. Simplcode's messages are
// English, so a provider starting label is its message.

const ACTIVITY_RUN_STATUSES = new Set(["starting", "running", "waiting"]);
const INTERRUPTIBLE_RUN_STATUSES = new Set(["starting", "running"]);
const PROVIDER_STARTING_RUN_STATUSES = new Set(["starting", "running"]);

function latestMatchingRun(
  projection: ThreadStructure,
  predicate: (run: OrchestrationV2ThreadProjection["runs"][number]) => boolean,
): OrchestrationV2ThreadProjection["runs"][number] | null {
  return projection.runs.reduce<OrchestrationV2ThreadProjection["runs"][number] | null>(
    (latest, candidate) =>
      predicate(candidate) && (latest === null || candidate.ordinal > latest.ordinal)
        ? candidate
        : latest,
    null,
  );
}

// Phases a provider can report while it prepares a turn; an unknown one keeps the plain label.
function providerStartingPhase(phase: string | undefined, provider: string) {
  switch (phase) {
    case "plugins":
      return msg("Loading {provider} plugins", { provider });
    case "mcp":
      return msg("Starting {provider} MCP servers", { provider });
    case "hooks":
      return msg("Loading {provider} hooks", { provider });
    case "skills":
      return msg("Loading {provider} rules and skills", { provider });
    case "resume":
      return msg("Resuming {provider} session", { provider });
    case "connecting":
      return msg("Connecting to {provider}", { provider });
    default:
      return msg("Starting {provider}", { provider });
  }
}

/** The instances a client knows, so a run names its provider before the provider session exists. */
type ProviderDrivers = ReadonlyArray<{
  readonly instanceId: ProviderInstanceId;
  readonly driver: ProviderDriverKind;
}>;

/** A provider that has not produced output yet: its logo, and the step it reports. */
export function presentProviderStarting(input: {
  readonly instanceId: ProviderInstanceId;
  readonly driver: ProviderDriverKind | undefined;
  readonly phase?: string | undefined;
}): Pick<
  ThreadRunSummary,
  "providerStartingLabel" | "providerStartingLabelMsg" | "providerStarting"
> {
  const name = input.driver === undefined ? undefined : PROVIDER_DISPLAY_NAMES[input.driver];
  const label =
    name === undefined
      ? msg("Starting", { $context: "a provider is launching" })
      : providerStartingPhase(input.phase, name);
  return {
    providerStartingLabel: label,
    providerStartingLabelMsg: label,
    ...(input.driver === undefined
      ? {}
      : { providerStarting: { instanceId: input.instanceId, driver: input.driver } }),
  };
}

// A session shared by several threads names the one thread its phase describes.
function startupPhaseFor(
  projection: ThreadStructure,
  session: OrchestrationV2ProviderSession | undefined,
) {
  return session?.startupPhaseThreadId === undefined ||
    session.startupPhaseThreadId === projection.thread.id
    ? session?.startupPhase
    : undefined;
}

function providerStarting(
  run: OrchestrationV2ThreadProjection["runs"][number],
  session: OrchestrationV2ProviderSession | undefined,
  phase: string | undefined,
  providers: ProviderDrivers | undefined,
) {
  return presentProviderStarting({
    instanceId: run.providerInstanceId,
    driver:
      session?.driver ??
      providers?.find((provider) => provider.instanceId === run.providerInstanceId)?.driver,
    phase,
  });
}

// A phase only describes a run that has not answered yet.
function runHasProviderOutput(projection: ThreadStructure, runId: RunId) {
  return projection.turnItems.some(
    (item) => item.runId === runId && item.providerTurnId !== null && item.type !== "user_message",
  );
}

function summarizeThreadRun(
  projection: ThreadStructure,
  run: OrchestrationV2ThreadProjection["runs"][number],
  providers?: ProviderDrivers,
): ThreadRunSummary {
  const turnStatus = ACTIVITY_RUN_STATUSES.has(run.status)
    ? latestProviderTurnForAttempt(projection.providerTurns, run.activeAttemptId)?.status
    : undefined;
  const session = projection.providerSessions.findLast(
    (candidate) => candidate.providerInstanceId === run.providerInstanceId,
  );
  const phase = startupPhaseFor(projection, session);
  return {
    runId: run.id,
    status: run.status,
    requestedAt: DateTime.formatIso(run.requestedAt),
    startedAt: run.startedAt === null ? null : DateTime.formatIso(run.startedAt),
    completedAt: run.completedAt === null ? null : DateTime.formatIso(run.completedAt),
    // A run counts as running before its provider opens; until a turn appears,
    // the provider can still be launching for minutes. Some providers keep
    // preparing after their turn opens and report that step until the first output.
    ...(turnStatus === undefined
      ? PROVIDER_STARTING_RUN_STATUSES.has(run.status)
        ? providerStarting(run, session, phase, providers)
        : {}
      : turnStatus === "pending" || turnStatus === "running"
        ? phase === undefined || runHasProviderOutput(projection, run.id)
          ? {}
          : providerStarting(run, session, phase, providers)
        : { turnEnded: true }),
  };
}

function presentedUsageLimitRun(
  projection: ThreadStructure,
): OrchestrationV2ThreadProjection["runs"][number] | null {
  const providerSession = projection.providerSessions.findLast(
    (session) => session.providerInstanceId === projection.thread.providerInstanceId,
  );
  return usageLimitRunPresentedAsLatest(
    projection.runs,
    projection.turnItems,
    providerSession?.lastError ?? null,
  );
}

function presentedLatestRun(
  projection: ThreadStructure,
): OrchestrationV2ThreadProjection["runs"][number] | null {
  return presentedUsageLimitRun(projection) ?? latestUnheldRun(projection.runs);
}

export function deriveLatestThreadRun(projection: ThreadStructure): ThreadRunSummary | null {
  const run = presentedLatestRun(projection);
  return run === null ? null : summarizeThreadRun(projection, run);
}

export function deriveThreadActivityRun(
  projection: ThreadStructure,
  providers?: ProviderDrivers,
): ThreadRunSummary | null {
  const run =
    latestMatchingRun(projection, (candidate) => ACTIVITY_RUN_STATUSES.has(candidate.status)) ??
    presentedLatestRun(projection);
  return run === null ? null : summarizeThreadRun(projection, run, providers);
}

/**
 * Provider-native subagent threads never get app runs: their work is a runless
 * root turn whose status follows the subagent.
 */
export function deriveRunlessWorkStartedAt(projection: ThreadStructure): string | null {
  const status = deriveProviderSubagentStatus(projection);
  return status !== null && isOrchestrationV2WorkActive(status.status) ? status.startedAt : null;
}

export interface ProviderSubagentStatus {
  readonly status: OrchestrationV2ExecutionNode["status"];
  readonly startedAt: string | null;
  readonly completedAt: string | null;
}

export function deriveProviderSubagentStatus(
  projection: ThreadStructure,
): ProviderSubagentStatus | null {
  if (!isProviderNativeSubagentThread(projection.thread)) return null;
  const node = projection.nodes.findLast(
    (candidate) => candidate.kind === "root_turn" && candidate.runId === null,
  );
  if (node === undefined) return null;
  return {
    status: node.status,
    startedAt: node.startedAt === null ? null : DateTime.formatIso(node.startedAt),
    completedAt: node.completedAt === null ? null : DateTime.formatIso(node.completedAt),
  };
}

/** The runtime summary a thread's structure determines: all of it but `updatedAt`. */
export function deriveThreadStructureRuntime(
  projection: ThreadStructure,
): ThreadStructureRuntime | null {
  const latestRun = deriveLatestThreadRun(projection);
  const providerSession = projection.providerSessions.findLast(
    (session) => session.providerInstanceId === projection.thread.providerInstanceId,
  );
  const usageLimitedRun = presentedUsageLimitRun(projection);
  const latestRunProjection = presentedLatestRun(projection);
  const activityRun = deriveThreadActivityRun(projection);
  const liveActivityRun = latestMatchingRun(projection, (run) =>
    ACTIVITY_RUN_STATUSES.has(run.status),
  );
  const backgroundWorkHoldsRun = backgroundWorkHoldsCompletion(
    derivePendingBackgroundWork({
      latestRun: latestRunProjection,
      providerThreads: projection.providerThreads,
      turnItems: projection.turnItems,
      activeProviderThreadId: projection.thread.activeProviderThreadId,
      runs: projection.runs,
    }),
  );
  // A pull request watch can hold a thread that never ran.
  if (latestRun === null && !backgroundWorkHoldsRun) return null;
  const activeRunId =
    latestMatchingRun(projection, (run) => INTERRUPTIBLE_RUN_STATUSES.has(run.status))?.id ?? null;
  const failure = latestRootProviderFailure(latestRunProjection, projection.turnItems);
  const sessionError = providerSession?.lastError ?? null;
  return {
    status: usageLimitedRun
      ? "failed"
      : backgroundWorkHoldsRun && latestRunProjection?.status !== "failed"
        ? "idle"
        : (activityRun?.status ?? "idle"),
    activeRunId,
    activityStartedAt:
      liveActivityRun === null
        ? null
        : DateTime.formatIso(orchestrationV2RunWorkStartedAt(liveActivityRun)),
    providerInstanceId: projection.thread.providerInstanceId,
    providerName: providerSession?.driver ?? null,
    ...threadErrorSummary(failure, sessionError),
  };
}

export function notificationChildThreadId(
  source: OrchestrationV2NotificationSource,
): ThreadId | undefined {
  switch (source.kind) {
    case "subagent":
    case "delegated_task":
      return source.childThreadId;
    case "command":
    case "monitor":
    case "background_task":
    case "system":
      return undefined;
    default:
      source satisfies never;
      return undefined;
  }
}
