import type * as DateTime from "effect/DateTime";
import type * as Effect from "effect/Effect";
import type {
  CheckpointScope,
  CommandId,
  ContextHandoff,
  ConversationMessage,
  ExecutionNode,
  ProviderThread,
  Run,
  RunAttempt,
  ThreadId,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";

/** The queued run a start picked, with the model selection it starts on. */
export interface QueuedRunCandidate {
  readonly projection: ThreadProjection;
  readonly queuedRun: Run;
  readonly queuedMessage: ConversationMessage | undefined;
}

/** The queued run's execution identity, once its records are all present. */
export interface QueuedRunStartTarget {
  readonly threadId: ThreadId;
  readonly projection: ThreadProjection;
  readonly queuedRun: Run;
  readonly queuedMessage: ConversationMessage;
  readonly ordinal: number;
  readonly commandId: CommandId;
  readonly rootNodeId: ExecutionNode["id"];
  readonly rootNode: ExecutionNode;
  readonly attempt: RunAttempt;
  readonly legacyQueuedTurnItem: Extract<TurnItem, { readonly type: "user_message" }> | undefined;
  readonly storedProviderThread: ProviderThread;
  readonly storedCheckpointScope: CheckpointScope | undefined;
  readonly now: DateTime.Utc;
}

/** The provider thread a queued run starts on, and the provider switch that takes it there. */
export interface QueuedProviderPlan {
  readonly targetAdapter: Effect.Success<
    ReturnType<OrchestratorContext["providerAdapters"]["get"]>
  >;
  readonly freshContext: boolean;
  readonly activeProviderThread: ProviderThread | undefined;
  readonly contextBoundary: number;
  readonly queuedProviderThread: ProviderThread;
  readonly selectionChanged: boolean;
  readonly switchPlan: Effect.Success<
    ReturnType<OrchestratorContext["providerSwitchService"]["plan"]>
  > | null;
}

/** What a queued run carries over from other provider threads: a resumed native thread or a handoff. */
export interface QueuedHandoffPlan {
  readonly canResumeAcrossInstances: boolean;
  readonly deliveryProviderThread: ProviderThread;
  readonly coveredRuns: ReadonlyArray<Run>;
  readonly handoff: ContextHandoff | null;
}
