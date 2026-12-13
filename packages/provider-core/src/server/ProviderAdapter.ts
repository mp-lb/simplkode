import type { HistoricalMessage } from "@mp-lb/simplkode-contracts";
import {
  ChatAttachment,
  CheckpointId,
  MessageId,
  ModelSelection,
  NodeId,
  AppThread,
  ConversationMessage,
  ExecutionNode,
  PendingBackgroundTask,
  ProviderSession,
  PlanArtifact,
  ProviderCapabilities,
  ProviderFailure,
  ProviderRetry,
  ProviderThread,
  ProviderTurn,
  RuntimeRequest,
  Subagent,
  TurnItem,
  ProviderApprovalDecision,
  ProviderInteractionMode,
  ProviderDriverKind,
  ProviderInstanceId,
  PositiveInt,
  ProviderUserInputAnswers,
  ProviderSessionId,
  ProviderThreadId,
  ProviderTurnId,
  RuntimeMode,
  RuntimeRequestId,
  RunAttemptId,
  RunId,
  ThreadId,
  TurnItemId,
} from "@mp-lb/simplkode-contracts";
import * as Context from "effect/Context";
import * as Schema from "effect/Schema";
import type * as Effect from "effect/Effect";
import type * as Scope from "effect/Scope";
import type * as Stream from "effect/Stream";

import type {
  ProviderSelectionTransitionInput,
  ProviderSelectionTransitionPlan,
} from "./selectionTransition.ts";

/** The folders of a multi-folder thread besides `cwd`. Single-folder threads omit it. */
const ProviderAdapterRuntimeWorkspace = Schema.Struct({
  folders: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      path: Schema.String,
      isGitRepository: Schema.Boolean,
    }),
  ),
  /** Folder paths outside `cwd`. Adapters grant them as writable roots where the provider can. */
  extraRoots: Schema.Array(Schema.String),
});
type ProviderAdapterRuntimeWorkspace = typeof ProviderAdapterRuntimeWorkspace.Type;

export const ProviderAdapterRuntimePolicy = Schema.Struct({
  runtimeMode: RuntimeMode,
  interactionMode: ProviderInteractionMode,
  cwd: Schema.NullOr(Schema.String),
  approvalPolicy: Schema.optional(Schema.Unknown),
  sandboxPolicy: Schema.optional(Schema.Unknown),
  workspace: Schema.optional(ProviderAdapterRuntimeWorkspace),
});
export type ProviderAdapterRuntimePolicy = typeof ProviderAdapterRuntimePolicy.Type;

export const ProviderAdapterTurnMessage = Schema.Struct({
  messageId: MessageId,
  text: Schema.String,
  attachments: Schema.Array(ChatAttachment),
  createdBy: ConversationMessage.fields.createdBy,
  creationSource: ConversationMessage.fields.creationSource,
  scheduledTaskId: ConversationMessage.fields.scheduledTaskId,
  senderThreadId: ConversationMessage.fields.senderThreadId,
});
export type ProviderAdapterTurnMessage = typeof ProviderAdapterTurnMessage.Type;

export const ProviderAdapterEvent = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("app_thread.created"),
    driver: ProviderDriverKind,
    appThread: AppThread,
    createOnly: Schema.optional(Schema.Boolean),
  }),
  Schema.Struct({
    type: Schema.Literal("provider_session.updated"),
    driver: ProviderDriverKind,
    providerSession: ProviderSession,
  }),
  Schema.Struct({
    type: Schema.Literal("provider_thread.updated"),
    driver: ProviderDriverKind,
    providerThread: ProviderThread,
    /** Work remaining at this point in the event stream, including native continuations. */
    pendingBackgroundWork: Schema.optional(Schema.Boolean),
    /** Persist idle background snapshots before a run subscriber exists. */
    sessionScoped: Schema.optional(Schema.Boolean),
    retainedNativeTurnIds: Schema.optional(Schema.Array(Schema.String)),
  }),
  /** The agent changed selected options itself, such as leaving plan mode once its plan ran. */
  Schema.Struct({
    type: Schema.Literal("thread_model_selection.updated"),
    driver: ProviderDriverKind,
    threadId: ThreadId,
    instanceId: ProviderInstanceId,
    /** Applies only where the thread still holds `from`, so newer user picks win. */
    changes: Schema.Array(
      Schema.Struct({ id: Schema.String, from: Schema.String, to: Schema.String }),
    ),
  }),
  Schema.Struct({
    type: Schema.Literal("provider_turn.updated"),
    driver: ProviderDriverKind,
    threadId: Schema.optional(ThreadId),
    providerTurn: ProviderTurn,
    /** Questions the adapter keeps open after this turn ends; the rest of the turn's are dismissed. */
    retainedRuntimeRequestIds: Schema.optional(Schema.Array(RuntimeRequestId)),
  }),
  Schema.Struct({
    type: Schema.Literal("node.updated"),
    driver: ProviderDriverKind,
    node: ExecutionNode,
  }),
  Schema.Struct({
    type: Schema.Literal("subagent.updated"),
    driver: ProviderDriverKind,
    subagent: Subagent,
  }),
  Schema.Struct({
    type: Schema.Literal("message.updated"),
    driver: ProviderDriverKind,
    message: ConversationMessage,
  }),
  Schema.Struct({
    type: Schema.Literal("turn_item.updated"),
    driver: ProviderDriverKind,
    turnItem: TurnItem,
    /** Persist recovered activity independently of a run subscription. */
    sessionScoped: Schema.optional(Schema.Boolean),
  }),
  /** A steer the provider queued stays `pending` until the agent reads it; `cancelled` if dropped unread. */
  Schema.Struct({
    type: Schema.Literal("steer.updated"),
    driver: ProviderDriverKind,
    threadId: ThreadId,
    runId: RunId,
    messageId: MessageId,
    status: Schema.Literals(["pending", "completed", "cancelled"]),
  }),
  // Start before the root terminal; clear only after the final covered projection.
  // Consumer lifetime cannot depend on a producer probe that runs ahead of its queue.
  Schema.Struct({
    type: Schema.Literal("background_work.updated"),
    driver: ProviderDriverKind,
    providerTurnId: ProviderTurnId,
    pending: Schema.Boolean,
  }),
  // The query process exited under a live session before this work reported back.
  Schema.Struct({
    type: Schema.Literal("background_work.lost"),
    driver: ProviderDriverKind,
    threadId: ThreadId,
    providerThreadId: ProviderThreadId,
    tasks: Schema.Array(PendingBackgroundTask),
  }),
  /** Unpersisted deltas go only to clients showing the row; final output arrives in turn_item.updated. */
  Schema.Struct({
    type: Schema.Literal("command_output.delta"),
    driver: ProviderDriverKind,
    threadId: ThreadId,
    itemId: TurnItemId,
    chunk: Schema.String,
  }),
  /** Unpersisted predicted next prompt; arrives after the run's root terminal. */
  Schema.Struct({
    type: Schema.Literal("prompt_suggestion.updated"),
    driver: ProviderDriverKind,
    threadId: ThreadId,
    runId: RunId,
    text: Schema.String,
  }),
  Schema.Struct({
    type: Schema.Literal("runtime_request.updated"),
    driver: ProviderDriverKind,
    threadId: Schema.optional(ThreadId),
    runtimeRequest: RuntimeRequest,
  }),
  Schema.Struct({
    type: Schema.Literal("plan.updated"),
    driver: ProviderDriverKind,
    plan: PlanArtifact,
  }),
  Schema.Struct({
    type: Schema.Literal("turn.terminal"),
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
    runOrdinal: PositiveInt,
    status: Schema.Literals(["completed", "interrupted", "cancelled"]),
    failure: Schema.Null,
    reason: Schema.optional(Schema.String),
    threadDisposition: Schema.Literals(["reusable", "broken"]),
    /** The provider dropped this turn's request before persisting it to native history. */
    promptDropped: Schema.optional(Schema.Literal(true)),
    retainedRuntimeRequestIds: Schema.optional(Schema.Array(RuntimeRequestId)),
  }),
  Schema.Struct({
    type: Schema.Literal("turn.terminal"),
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
    runOrdinal: PositiveInt,
    failureItemOrdinal: PositiveInt,
    /** The row the failure lands on; defaults to the turn's `terminal-failure` row. */
    failureItemId: Schema.optional(TurnItemId),
    status: Schema.Literal("failed"),
    failure: ProviderFailure,
    retry: Schema.optional(ProviderRetry),
    retryStartedAt: Schema.optional(Schema.DateTimeUtc),
    threadDisposition: Schema.Literals(["reusable", "broken"]),
    /** The provider dropped this turn's request before persisting it to native history. */
    promptDropped: Schema.optional(Schema.Literal(true)),
    /** Child turns outlive root failure and report their own terminals; otherwise open children settle. */
    childTurnsContinue: Schema.optional(Schema.Literal(true)),
    retainedRuntimeRequestIds: Schema.optional(Schema.Array(RuntimeRequestId)),
  }),
]);
export type ProviderAdapterEvent = typeof ProviderAdapterEvent.Type;

class ProviderAdapterCapabilitiesError extends Schema.TaggedError<ProviderAdapterCapabilitiesError>()(
  "ProviderAdapterCapabilitiesError",
  {
    driver: ProviderDriverKind,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to read ${this.driver} provider capabilities.`;
  }
}

export class ProviderAdapterOpenSessionError extends Schema.TaggedError<ProviderAdapterOpenSessionError>()(
  "ProviderAdapterOpenSessionError",
  {
    driver: ProviderDriverKind,
    providerSessionId: ProviderSessionId,
    requiresSignIn: Schema.optional(Schema.Literal(true)),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to open ${this.driver} provider session ${this.providerSessionId}.`;
  }
}

class ProviderAdapterCloseSessionError extends Schema.TaggedError<ProviderAdapterCloseSessionError>()(
  "ProviderAdapterCloseSessionError",
  {
    driver: ProviderDriverKind,
    providerSessionId: ProviderSessionId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to close ${this.driver} provider session ${this.providerSessionId}.`;
  }
}

export class ProviderAdapterResumeThreadError extends Schema.TaggedError<ProviderAdapterResumeThreadError>()(
  "ProviderAdapterResumeThreadError",
  {
    driver: ProviderDriverKind,
    providerSessionId: ProviderSessionId,
    providerThreadId: ProviderThreadId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to resume ${this.driver} provider thread ${this.providerThreadId}.`;
  }
}

/**
 * The native thread is live in another process that owns its writes. Starting
 * a replacement would split the conversation, so callers must not fall back.
 */
export class ProviderAdapterThreadInUseError extends Schema.TaggedError<ProviderAdapterThreadInUseError>()(
  "ProviderAdapterThreadInUseError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    detail: Schema.String,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return this.detail;
  }
}

/**
 * The user sent `/compact` to a driver whose session has no native compaction.
 */
export class ProviderResumeUnsupportedError extends Schema.TaggedError<ProviderResumeUnsupportedError>()(
  "ProviderResumeUnsupportedError",
  { driver: ProviderDriverKind, providerThreadId: ProviderThreadId },
) {
  override get message(): string {
    return "This provider cannot resume without a new message. Send a message to continue.";
  }
}

export class ProviderCompactionUnsupportedError extends Schema.TaggedError<ProviderCompactionUnsupportedError>()(
  "ProviderCompactionUnsupportedError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
  },
) {
  override get message(): string {
    return "This provider does not support /compact. Start a new thread to continue with a fresh context.";
  }
}

export class ProviderAdapterEnsureThreadError extends Schema.TaggedError<ProviderAdapterEnsureThreadError>()(
  "ProviderAdapterEnsureThreadError",
  {
    driver: ProviderDriverKind,
    threadId: ThreadId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to ensure ${this.driver} provider thread for app thread ${this.threadId}.`;
  }
}

export class ProviderAdapterRollbackThreadError extends Schema.TaggedError<ProviderAdapterRollbackThreadError>()(
  "ProviderAdapterRollbackThreadError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    checkpointId: Schema.optional(CheckpointId),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to roll back ${this.driver} provider thread ${this.providerThreadId}.`;
  }
}

export class ProviderAdapterTurnStartError extends Schema.TaggedError<ProviderAdapterTurnStartError>()(
  "ProviderAdapterTurnStartError",
  {
    driver: ProviderDriverKind,
    threadId: ThreadId,
    providerThreadId: ProviderThreadId,
    runId: RunId,
    cause: Schema.optional(Schema.Defect()),
    /** The agent received no part of the turn, so context staged for it is still unsent. */
    refusedBeforePrompt: Schema.optional(Schema.Boolean),
  },
) {
  override get message(): string {
    return `Failed to start run ${this.runId} on ${this.driver} provider thread ${this.providerThreadId}.`;
  }
}

export class ProviderAdapterSteerRunUnsupportedError extends Schema.TaggedError<ProviderAdapterSteerRunUnsupportedError>()(
  "ProviderAdapterSteerRunUnsupportedError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
  },
) {
  override get message(): string {
    return `${this.driver} provider thread ${this.providerThreadId} does not support active-run steering.`;
  }
}

class ProviderAdapterSteerDeclinedError extends Schema.TaggedError<ProviderAdapterSteerDeclinedError>()(
  "ProviderAdapterSteerDeclinedError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
  },
) {}

export class ProviderAdapterSteerRunError extends Schema.TaggedError<ProviderAdapterSteerRunError>()(
  "ProviderAdapterSteerRunError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to steer active run ${this.providerTurnId} on ${this.driver} provider thread ${this.providerThreadId}.`;
  }
}

export class ProviderAdapterInterruptError extends Schema.TaggedError<ProviderAdapterInterruptError>()(
  "ProviderAdapterInterruptError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to interrupt ${this.driver} provider turn ${this.providerTurnId}.`;
  }
}

/** The provider did not confirm a stop in time; its processes may still be running. */
export class ProviderAdapterInterruptTimeoutError extends Schema.TaggedError<ProviderAdapterInterruptTimeoutError>()(
  "ProviderAdapterInterruptTimeoutError",
  {
    driver: ProviderDriverKind,
    providerThreadId: ProviderThreadId,
    providerTurnId: ProviderTurnId,
    timeoutMs: Schema.Number,
  },
) {
  override get message(): string {
    return `The ${this.driver} provider did not confirm stopping turn ${this.providerTurnId} within ${this.timeoutMs} ms.`;
  }
}

export class ProviderAdapterRuntimeRequestResponseError extends Schema.TaggedError<ProviderAdapterRuntimeRequestResponseError>()(
  "ProviderAdapterRuntimeRequestResponseError",
  {
    driver: ProviderDriverKind,
    requestId: RuntimeRequestId,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to respond to ${this.driver} runtime request ${this.requestId}.`;
  }
}

export class ProviderAdapterEventStreamError extends Schema.TaggedError<ProviderAdapterEventStreamError>()(
  "ProviderAdapterEventStreamError",
  {
    driver: ProviderDriverKind,
    providerSessionId: ProviderSessionId,
    /** Set when the engine closed the session because this thread detached from it, not the provider. */
    detachedThreadId: Schema.optional(ThreadId),
    /** Set when the engine raised this itself; unset when the adapter reported its runtime failing. */
    raisedByEngine: Schema.optional(Schema.Boolean),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed while streaming ${this.driver} provider session ${this.providerSessionId} events.`;
  }
}

// Only fixed reasons reach failure messages; detail can contain private configuration.
const ProviderAdapterFailureReason = Schema.Literals([
  "previous_turn_active",
  "attachment_unreadable",
]);
export type ProviderAdapterFailureReason = typeof ProviderAdapterFailureReason.Type;

export class ProviderAdapterProtocolError extends Schema.TaggedError<ProviderAdapterProtocolError>()(
  "ProviderAdapterProtocolError",
  {
    driver: ProviderDriverKind,
    detail: Schema.String,
    reason: Schema.optional(ProviderAdapterFailureReason),
    cause: Schema.optional(Schema.Defect()),
    payload: Schema.optional(Schema.Unknown),
    /** The agent received no part of the turn, so context staged for it is still unsent. */
    refusedBeforePrompt: Schema.optional(Schema.Boolean),
  },
) {
  override get message(): string {
    return `${this.driver} provider protocol error: ${this.detail}.`;
  }
}

export class ProviderAdapterSessionStoppedError extends Schema.TaggedError<ProviderAdapterSessionStoppedError>()(
  "ProviderAdapterSessionStoppedError",
  { driver: ProviderDriverKind },
) {
  override get message(): string {
    return `No running ${this.driver} session owns this thread.`;
  }
}

/** Building an instance's adapter failed. */
export class ProviderAdapterDriverCreateError extends Schema.TaggedError<ProviderAdapterDriverCreateError>()(
  "ProviderAdapterDriverCreateError",
  {
    driver: ProviderDriverKind,
    instanceId: ProviderInstanceId,
    detail: Schema.String,
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Failed to create provider adapter ${this.instanceId} (${this.driver}): ${this.detail}`;
  }
}

export const ProviderAdapterError = Schema.Union([
  ProviderAdapterCapabilitiesError,
  ProviderAdapterOpenSessionError,
  ProviderAdapterCloseSessionError,
  ProviderAdapterResumeThreadError,
  ProviderAdapterThreadInUseError,
  ProviderAdapterEnsureThreadError,
  ProviderAdapterRollbackThreadError,
  ProviderAdapterTurnStartError,
  ProviderResumeUnsupportedError,
  ProviderAdapterSteerRunUnsupportedError,
  ProviderAdapterSteerRunError,
  ProviderAdapterSteerDeclinedError,
  ProviderAdapterInterruptError,
  ProviderAdapterInterruptTimeoutError,
  ProviderAdapterRuntimeRequestResponseError,
  ProviderAdapterEventStreamError,
  ProviderAdapterProtocolError,
  ProviderAdapterSessionStoppedError,
]);
export type ProviderAdapterError = typeof ProviderAdapterError.Type;

export interface ProviderAdapterOpenSessionInput {
  readonly threadId: ThreadId;
  readonly providerSessionId: ProviderSessionId;
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: ProviderAdapterRuntimePolicy;
  /** Labs flag, read live: emit `prompt_suggestion.updated` after completed turns, where the provider can. */
  readonly promptSuggestions?: Effect.Effect<boolean>;
  readonly resumeFromSession?: ProviderSession;
  readonly initialNativeThreadId?: string;
  readonly initialProviderItemIdentityVersion?: 2;
}

export interface ProviderAdapterEnsureThreadInput {
  readonly threadId: ThreadId;
  readonly title?: string;
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: ProviderAdapterRuntimePolicy;
  readonly providerSessionId?: ProviderSessionId;
  readonly existingProviderThread?: ProviderThread;
  readonly forceNewNativeThread?: boolean;
}

/** One message of the thread's conversation so far, for providers that keep no history of their own. */
export interface ProviderAdapterConversationMessage {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface ProviderAdapterTurnInput {
  readonly appThread: AppThread;
  readonly threadId: ThreadId;
  readonly runId: RunId;
  readonly runOrdinal: number;
  readonly nativeThreadHasTurns?: boolean;
  readonly providerTurnOrdinal: number;
  readonly restartContinuationOfRunId?: RunId;
  readonly resume?: true;
  readonly attemptId: RunAttemptId;
  readonly rootNodeId: NodeId;
  readonly providerThread: ProviderThread;
  readonly message: ProviderAdapterTurnMessage;
  /** Leading characters of `message.text` that are inline handoff context, not the user's words. */
  readonly inlineContextLength?: number;
  readonly modelSelection: ModelSelection;
  readonly runtimePolicy: ProviderAdapterRuntimePolicy;
  /**
   * The thread's earlier messages, oldest first, without this turn's. Set only for sessions that
   * ask for it with `wantsConversationHistory`.
   */
  readonly conversation?: ReadonlyArray<ProviderAdapterConversationMessage>;
}

export type ProviderAdapterResumeTurnInput = Omit<
  ProviderAdapterTurnInput,
  "message" | "resume"
> & {
  readonly messageId: MessageId;
};

export function resumeTurnInput(
  input: ProviderAdapterResumeTurnInput,
): ProviderAdapterTurnInput {
  const { messageId, ...turn } = input;
  return {
    ...turn,
    resume: true,
    message: { messageId, text: "", attachments: [], createdBy: "user", creationSource: "server" },
  };
}

export interface ProviderAdapterSteerInput {
  readonly threadId: ThreadId;
  readonly runId: RunId;
  readonly providerThread: ProviderThread;
  readonly providerTurnId: ProviderTurnId;
  readonly message: ProviderAdapterTurnMessage;
  /** The selection sent with the message when it differs from the running turn's. */
  readonly modelSelection?: ModelSelection;
}

export interface ProviderAdapterInterruptInput {
  readonly providerThread: ProviderThread;
  readonly providerTurnId: ProviderTurnId;
  readonly requestRuntimeRestart?: boolean;
}

export interface ProviderAdapterRuntimeRequestResponseInput {
  readonly requestId: RuntimeRequestId;
  readonly decision?: ProviderApprovalDecision;
  readonly feedback?: string;
  readonly answers?: ProviderUserInputAnswers;
}

export interface ProviderAdapterThreadSnapshot {
  readonly providerThread: ProviderThread;
  readonly messages: ReadonlyArray<ConversationMessage>;
  /** Ids in `messages` that hold the agent's reasoning, not its reply. */
  readonly reasoningMessageIds?: ReadonlyArray<ConversationMessage["id"]>;
  readonly runtimeRequests: ReadonlyArray<RuntimeRequest>;
  readonly providerPayload?: unknown;
}

export type ProviderAdapterRollbackTarget =
  | {
      readonly type: "thread_start";
      readonly checkpointId: CheckpointId;
      readonly appRunOrdinal: 0;
    }
  | {
      readonly type: "provider_turn";
      readonly checkpointId: CheckpointId;
      readonly appRunOrdinal: number;
      readonly providerTurn: ProviderTurn;
      readonly message?: Pick<ConversationMessage, "role" | "text" | "attachments">;
    };

export interface ProviderAdapterRollbackThreadInput {
  readonly providerThread: ProviderThread;
  readonly target: ProviderAdapterRollbackTarget;
  readonly providerThreadTurns: ReadonlyArray<ProviderTurn>;
}

export interface ProviderAdapterEventSubscription {
  readonly events: Stream.Stream<ProviderAdapterEvent, ProviderAdapterError>;
  readonly close: Effect.Effect<void>;
}

export interface ProviderAdapterHistoricalContext {
  readonly messages: ReadonlyArray<HistoricalMessage>;
  readonly context: string;
}

/**
 * Signs one of the session's MCP servers in. `start` returns the page to approve
 * on; `complete` takes the address the browser was sent back to afterwards,
 * usually a localhost page that may sit on another machine, and finishes here.
 */
export type ProviderAdapterSubagentOutcome = {
  readonly status: "completed" | "failed" | "cancelled";
  readonly completedAt: NonNullable<Subagent["completedAt"]>;
  readonly result: Subagent["result"];
};

export interface ProviderAdapterSessionRuntime {
  readonly instanceId: ProviderInstanceId;
  readonly driver: ProviderDriverKind;
  readonly providerSessionId: ProviderSessionId;
  readonly providerSession: ProviderSession;
  readonly events: Stream.Stream<ProviderAdapterEvent, ProviderAdapterError>;
  /** Manager runtimes broadcast independent subscriptions; adapters may expose only a single-consumer stream. */
  readonly subscribeEvents?: Effect.Effect<ProviderAdapterEventSubscription>;
  readonly hasPendingBackgroundWork?: Effect.Effect<boolean>;
  /** Root-subscription probe; replacement checks opt in to subagents owned by the live process. */
  readonly hasPendingBackgroundWorkForThread?: (
    providerThread: ProviderThread,
    options?: { readonly includeSubagents?: boolean },
  ) => Effect.Effect<boolean>;
  /**
   * Set only if all session background tasks and tool calls end with its process. Releasing the
   * session then clears its task roster and interrupts its open tool calls; otherwise threads
   * must keep Waiting.
   */
  readonly backgroundTasksEndWithProcess?: true;
  /**
   * Set by providers with no history of their own, such as model APIs: the engine then sends each
   * turn the thread's conversation so far (`ProviderAdapterTurnInput.conversation`) from its records.
   */
  readonly wantsConversationHistory?: true;
  readonly getModelContextWindow?: (
    modelSelection: ModelSelection,
    cwd?: string | null,
  ) => number | undefined;
  readonly canReuseContextUsage?: (previous: ModelSelection, next: ModelSelection) => boolean;
  /**
   * False when the native session no longer holds a cancelled turn's request. Set only by
   * providers that can drop one, so a turn a restart cut off is settled like a Stop.
   */
  readonly nativeTurnKept?: (input: {
    readonly providerThread: ProviderThread;
    readonly nativeTurnId: string;
  }) => Effect.Effect<boolean, ProviderAdapterError>;
  /** Excludes turn-scoped options from native thread load matching. */
  readonly normalizeThreadLoadModelSelection?: (selection: ModelSelection) => ModelSelection;
  readonly ensureThread: (
    input: ProviderAdapterEnsureThreadInput,
  ) => Effect.Effect<ProviderThread, ProviderAdapterError>;
  readonly resumeThread: (input: {
    readonly providerThread: ProviderThread;
    readonly threadId?: ThreadId;
    readonly modelSelection?: ModelSelection;
    readonly runtimePolicy?: ProviderAdapterRuntimePolicy;
  }) => Effect.Effect<ProviderThread, ProviderAdapterError>;
  /** False means the native protocol explicitly does not support history injection. */
  readonly injectHistory?: (
    input: ProviderAdapterHistoricalContext & {
      readonly providerThread: ProviderThread;
    },
  ) => Effect.Effect<boolean, ProviderAdapterError>;
  readonly startTurn: (
    input: ProviderAdapterTurnInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  readonly resumeTurn?: (
    input: ProviderAdapterResumeTurnInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  readonly compactThread?: (
    input: ProviderAdapterTurnInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  readonly steerTurn: (
    input: ProviderAdapterSteerInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  /** Applies a thread's new selection to its running process where the provider can; otherwise it waits for the next turn. */
  readonly applyModelSelection?: (input: {
    readonly providerThread: ProviderThread;
    readonly modelSelection: ModelSelection;
  }) => Effect.Effect<void, ProviderAdapterError>;
  /** Renames the provider's native session while its process is running; otherwise the next turn does. */
  readonly applyThreadTitle?: (input: {
    readonly providerThread: ProviderThread;
    readonly title: string;
  }) => Effect.Effect<void, ProviderAdapterError>;
  readonly stopTask?: (input: {
    readonly providerThread: ProviderThread;
    readonly taskId: string;
  }) => Effect.Effect<void, ProviderAdapterError>;
  /**
   * Marks or unmarks background tasks the agent will resume from, using the ids the agent saw.
   * Ids not running on this provider thread come back unmatched and change nothing.
   */
  readonly awaitBackgroundTasks?: (input: {
    readonly providerThread: ProviderThread;
    readonly taskIds: ReadonlyArray<string>;
    readonly awaited: boolean;
    readonly needsUserAction: boolean;
  }) => Effect.Effect<{ readonly matched: ReadonlyArray<string> }, ProviderAdapterError>;
  readonly interruptTurn: (
    input: ProviderAdapterInterruptInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  readonly stopSubagent?: (input: {
    readonly providerThread: ProviderThread;
    readonly nativeTaskId: string;
    /** A delayed Stop must not interrupt a task resumed after this request. */
    readonly requestedAt?: NonNullable<Subagent["startedAt"]>;
  }) => Effect.Effect<void | ProviderAdapterSubagentOutcome, ProviderAdapterError>;
  readonly unloadThread?: (input: {
    readonly providerThread: ProviderThread;
    /** Wait for native unload before another runtime takes over this thread. */
    readonly awaitClosed?: boolean;
    /** Also hide it from the provider's own clients where it can; resuming it must restore it. */
    readonly archive?: boolean;
  }) => Effect.Effect<void, ProviderAdapterError>;
  readonly respondToRuntimeRequest: (
    input: ProviderAdapterRuntimeRequestResponseInput,
  ) => Effect.Effect<void, ProviderAdapterError>;
  readonly rollbackThread: (
    input: ProviderAdapterRollbackThreadInput,
  ) => Effect.Effect<ProviderAdapterThreadSnapshot, ProviderAdapterError>;
}

export class ProviderAdapter extends Context.Service<
  ProviderAdapter,
  {
    readonly instanceId: ProviderInstanceId;
    readonly driver: ProviderDriverKind;
    /**
     * Set when `openSession` rates the version the runtime reports at its handshake. The host then
     * skips its own check, which only knows the version from the last status probe.
     */
    readonly checksVersionAtHandshake?: boolean;
    readonly getCapabilities: () => Effect.Effect<
      ProviderCapabilities,
      ProviderAdapterError
    >;
    readonly planSelectionTransition: (
      input: ProviderSelectionTransitionInput,
    ) => Effect.Effect<ProviderSelectionTransitionPlan, ProviderAdapterError>;
    readonly openSession: (
      input: ProviderAdapterOpenSessionInput,
    ) => Effect.Effect<ProviderAdapterSessionRuntime, ProviderAdapterError, Scope.Scope>;
  }
>()("@t3tools/provider-core/server/ProviderAdapter/ProviderAdapter") {}
