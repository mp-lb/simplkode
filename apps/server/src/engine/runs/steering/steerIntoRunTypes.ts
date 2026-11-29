import type * as DateTime from "effect/DateTime";
import type * as Ref from "effect/Ref";
import type {
  ChatAttachment,
  ContextHandoff,
  ConversationMessage,
  DomainEvent,
  EngineCommand,
  ExecutionNode,
  ModelSelection,
  ProviderSessionId,
  ProviderThread,
  ProviderTurn,
  Run,
  RunAttempt,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import type { ProviderAdapterSessionRuntime } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderSelectionTransitionPlan } from "@mp-lb/simplcode-provider-core/server/selectionTransition";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";

/** What `dispatchSteerIntoRun` takes: the message and the run it steers. */
export interface SteerIntoRunInput {
  readonly command: Extract<
    EngineCommand,
    { readonly type: "message.dispatch" | "queued-message.promote-to-steer" }
  >;
  readonly events: Ref.Ref<Array<DomainEvent>>;
  readonly effects: Ref.Ref<Array<PendingOrchestrationEffect>>;
  readonly projection: Pick<
    ThreadProjection,
    | "runs"
    | "messages"
    | "providerSessions"
    | "providerThreads"
    | "providerTurns"
    | "subagents"
    | "attempts"
    | "nodes"
    | "thread"
    | "turnItems"
  >;
  readonly modelSelection: ModelSelection;
  readonly targetRunId: Run["id"];
  readonly messageId: ConversationMessage["id"];
  readonly text: string;
  readonly attachments: ReadonlyArray<ChatAttachment>;
  readonly createdBy: ConversationMessage["createdBy"];
  readonly creationSource: ConversationMessage["creationSource"];
  readonly scheduledTaskId?: ConversationMessage["scheduledTaskId"];
  readonly senderThreadId?: ConversationMessage["senderThreadId"];
  readonly idleCompaction?: ConversationMessage["idleCompaction"];
  readonly delegatedCompletion?: ConversationMessage["delegatedCompletion"];
  readonly notification?: ConversationMessage["notification"];
  readonly forceRestart: boolean;
}

/** The running turn a steer joins, once the steer has passed every check. */
export interface SteerTarget {
  readonly targetRun: Run;
  readonly rootNodeId: ExecutionNode["id"];
  readonly providerThread: ProviderThread;
  readonly providerSessionId: ProviderSessionId;
  readonly providerTurn: ProviderTurn;
  readonly session: ProviderAdapterSessionRuntime;
}

/** What every step after the checks shares: the target, the clock and the selection change. */
export interface SteerState extends SteerTarget {
  readonly input: SteerIntoRunInput;
  readonly now: DateTime.Utc;
  readonly emitEvent: ReturnType<OrchestratorContext["emit"]>;
  readonly selectionChanged: boolean;
  readonly providerInstanceChanged: boolean;
  readonly selectionTransition: ProviderSelectionTransitionPlan | null;
}

/** How a steering restart moves the run's provider session, as the `provider-turn.restart` effect takes it. */
export type SteerRestartSessionTransition =
  | {
      readonly type: "replace";
      readonly replacementProviderSessionId: ProviderSessionId;
    }
  | { readonly type: "detach" };

/** Where a steering restart takes the run: its next attempt, provider thread, session and handoff. */
export interface SteerRestartPlan {
  readonly currentAttempt: RunAttempt | undefined;
  readonly currentRootNode: ExecutionNode | undefined;
  readonly attemptOrdinal: number;
  readonly nextAttemptId: RunAttempt["id"];
  readonly nextRootNodeId: ExecutionNode["id"];
  readonly restartProviderThread: ProviderThread;
  readonly restartSessionTransition: SteerRestartSessionTransition | null;
  readonly restartHandoff: ContextHandoff | null;
  readonly requiresProviderThreadHandoff: boolean;
  readonly requiresProviderSessionRestart: boolean;
}
