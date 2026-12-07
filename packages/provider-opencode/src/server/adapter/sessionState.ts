import type * as DateTime from "effect/DateTime";
import type * as Deferred from "effect/Deferred";
import type * as Semaphore from "effect/Semaphore";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type {
  Event as OpenCodeEvent,
  Part as OpenCodePart,
  PermissionRequest,
  PermissionRuleset,
  QuestionRequest,
  ToolPart,
} from "@opencode-ai/sdk/v2";
import type {
  AppThread,
  ExecutionNode,
  ModelSelection,
  PlanId,
  ProviderFailure,
  ProviderThread,
  ProviderTurn,
  RuntimeRequest,
  RuntimeRequestId,
  Subagent,
  ThreadId,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type { OpenCodeTurnTokenUsageAccumulator } from "./tokenUsage.ts";
import type { OpenCodePermissionRequestKind } from "./permissions.ts";

export type TerminalTurnStatus = Extract<
  ProviderTurn["status"],
  "completed" | "interrupted" | "failed" | "cancelled"
>;

export interface ActiveOpenCodeTurn {
  readonly usage: OpenCodeTurnTokenUsageAccumulator;
  readonly isRoot: boolean;
  readonly threadId: ThreadId;
  readonly runId: ProviderAdapter.ProviderAdapterTurnInput["runId"] | null;
  readonly rootNodeId: ProviderAdapter.ProviderAdapterTurnInput["rootNodeId"];
  readonly appThread: AppThread;
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: ProviderAdapter.ProviderAdapterRuntimePolicy;
  readonly providerTurnId: ProviderTurn["id"];
  readonly providerThreadId: ProviderTurn["providerThreadId"];
  readonly runOrdinal: number;
  readonly startedAt: DateTime.Utc;
  readonly itemOrdinals: Map<string, number>;
  readonly parts: Map<string, Exclude<OpenCodePart, ToolPart>>;
  readonly partIdsByMessage: Map<string, Set<string>>;
  readonly toolNamesByCallId: Map<string, string>;
  mcpServerNames?: ReadonlyArray<string>;
  readonly providerTurn: ProviderTurn;
  nextItemOrdinal: number;
  nativeUserMessageId: string | null;
  unsentRootPromptId: string | null;
  admissionMessageId: string | null;
  readonly priorWakePromptIds: Set<string>;
  priorWakeSettled: Deferred.Deferred<void> | null;
  interrupted: boolean;
  finalized: boolean;
  contextOverflow: ProviderFailure | null;
  planId: PlanId | null;
  admissionGeneration: number;
  admissionReconciliationGeneration: number | null;
  admissionPending: boolean;
  admissionAccepted: boolean;
  admissionMessageObserved: boolean;
  idleDuringAdmission: boolean;
  admissionUncertain: boolean;
  admissionStatusSequence: number;
  admissionSettled: Deferred.Deferred<void>;
  admissionAbortController: AbortController | null;
}

export interface OpenCodeSubagentContext {
  readonly nativeItemId: string;
  readonly nodeId: Subagent["id"];
  readonly parentState: OpenCodeThreadState;
  readonly parentTurn: ActiveOpenCodeTurn;
  readonly prompt: string;
  readonly title: string | null;
  readonly startedAt: DateTime.Utc;
  childSessionId: string | null;
  childThreadId: ThreadId | null;
  childProviderThreadId: ProviderThread["id"] | null;
  model: string | null;
  result: string | null;
  // A background task call returns at launch; held here until its child session stops.
  launch: ToolPart | null;
}

/** Root work OpenCode began with no engine turn, such as a background task's result; held until a run admits it. */
export interface OpenCodeWake {
  readonly events: Array<OpenCodeEvent>;
  // A user message alone can be a late update; only a busy root is work worth a run.
  offered: boolean;
  cancelling: boolean;
  readonly admission: Deferred.Deferred<boolean>;
  settled: Deferred.Deferred<void>;
}

export interface OpenCodeThreadState {
  readonly nativeSessionId: string;
  providerThread: ProviderThread;
  appThread: AppThread | null;
  activeTurn: ActiveOpenCodeTurn | null;
  readonly providerTurns: Map<string, ProviderTurn>;
  readonly runtimeRequests: Map<string, RuntimeRequest>;
  readonly messageRoles: Map<string, "user" | "assistant">;
  readonly userMessageIds: Array<string>;
  parentSubagent: OpenCodeSubagentContext | null;
  // null: a child resumed after a restart, whose next ordinal is recovered from OpenCode.
  nextChildTurnOrdinal: number | null;
  nextAdmissionGeneration: number;
  wake: OpenCodeWake | null;
  readonly lifecyclePermit: Semaphore.Semaphore;
  permission: PermissionRuleset;
  /** Parent rules last written into this child's `permission`; empty for root sessions. */
  inheritedPermission: PermissionRuleset;
}

export interface OpenCodeRequestOwner {
  readonly state: OpenCodeThreadState;
  readonly turn: ActiveOpenCodeTurn;
  readonly subagent: OpenCodeSubagentContext | null;
}

export function topLevelRequestOwner(state: OpenCodeThreadState): OpenCodeRequestOwner | undefined {
  let owner = state;
  let subagent: OpenCodeSubagentContext | null = null;
  while (owner.parentSubagent !== null) {
    subagent = owner.parentSubagent;
    owner = subagent.parentState;
  }
  return owner.activeTurn === null ? undefined : { state: owner, turn: owner.activeTurn, subagent };
}

export interface PendingOpenCodeRequest {
  readonly requestId: RuntimeRequestId;
  readonly nativeRequestId: string;
  readonly nativeSessionId: string;
  readonly turn: ActiveOpenCodeTurn;
  readonly state: OpenCodeThreadState;
  readonly nodeId: ExecutionNode["id"];
  readonly parentNodeId: ExecutionNode["id"];
  readonly turnItemId: TurnItem["id"];
  readonly requestKind: OpenCodePermissionRequestKind | "user_input";
  readonly createdAt: DateTime.Utc;
  readonly permission?: PermissionRequest;
  readonly question?: QuestionRequest;
}
